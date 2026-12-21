import { openAuth } from './auth.js'
import { accountKey, sessionRevoked } from './accounts.js'
import {
  NUANCE_API,
  isRubyCompEmail,
  nuanceConfigured,
  nuancePersonaId,
  publicRubyConfig,
  rubyFromEmail,
  rubySecondsCap,
  rubyTrialSecondsCap,
  sendMode,
} from './rubyConfig.js'
import { nuanceSessionBody } from './rubyPrompt.js'
import { prefsContainProgram, remainingSeconds, sanitizePrefs, withFreshPeriod } from './rubyStore.js'
import { searchApartments } from './rubySearch.js'
import { deliverInquiry, draftInquiry, publicInquiry } from './rubyInquiry.js'
import { applyBillingEvent, createCheckoutSession, createPortalSession, verifyStripeWebhook } from './billing.js'

function json(status, body, cookies = []) {
  return { status, json: body, cookies }
}

function originOk(origin, requestOrigin) {
  return Boolean(origin && requestOrigin && origin === requestOrigin)
}

async function loadAuth({ cookieHeader, ip, secret, googleClientId, usage, accounts, secure, now }) {
  let auth = await openAuth({ cookieHeader, ip, secret, googleClientId, usage, secure, now })
  if (auth.signedIn && accounts?.status) {
    let status
    try {
      status = await accounts.status(accountKey(auth.sub))
    } catch {
      status = null
    }
    if (sessionRevoked(status, auth.issuedAt)) {
      const withoutSession = String(cookieHeader || '').split(';').filter((part) => part.trim().split('=')[0] !== 'lp_session').join(';')
      auth = await openAuth({ cookieHeader: withoutSession, ip, secret, googleClientId, usage, secure, now })
      auth.cookies.push(auth.clearedSessionCookie())
    }
  }
  return auth
}

function bookId(auth, preview) {
  if (auth.signedIn) return accountKey(auth.sub)
  if (preview) return `preview:${auth.guestId || 'guest'}`
  return ''
}

function nuanceApiMessage(status, data) {
  const detail = typeof data?.detail === 'string'
    ? data.detail
    : typeof data?.message === 'string'
      ? data.message
      : typeof data?.error === 'string'
        ? data.error
        : ''
  const code = typeof data?.code === 'string' ? data.code : ''
  const parts = [`Nuance Labs session token failed (${status || 502})`]
  if (code) parts.push(code)
  if (detail) parts.push(detail)
  if (!code && !detail && data && typeof data === 'object' && Object.keys(data).length) {
    parts.push(JSON.stringify(data))
  }
  return parts.join(': ')
}

function rubyAccessActive(state, auth, env) {
  if (state?.subscriptionStatus === 'active' || state?.subscriptionStatus === 'trialing') return true
  return Boolean(auth?.signedIn && isRubyCompEmail(auth.email, env))
}

function rubyLiveSecondsCap(state, auth, env) {
  if (auth?.signedIn && isRubyCompEmail(auth.email, env)) return rubySecondsCap(env)
  if (state?.subscriptionStatus === 'trialing') return rubyTrialSecondsCap()
  return rubySecondsCap(env)
}

async function mintNuanceToken({ env, endUserId, fetchImpl }) {
  const response = await fetchImpl(`${NUANCE_API}/session-tokens`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.NUANCE_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(nuanceSessionBody({
      endUserId,
      personaId: nuancePersonaId(env),
    })),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.token) {
    return {
      ok: false,
      status: response.status || 502,
      message: nuanceApiMessage(response.status, data),
      nuance: data,
    }
  }
  return { ok: true, token: data.token, expiresAt: data.expires_at, warnings: data.warnings || [] }
}

export async function handleRubyApi({
  method,
  pathname,
  body = {},
  rawBody = '',
  cookieHeader = '',
  origin = '',
  requestOrigin = '',
  ip = '',
  secret = '',
  googleClientId = '',
  usage = null,
  accounts = null,
  secure = false,
  now = new Date(),
  env = {},
  store,
  listingsKv = null,
  signatureHeader = '',
  fetchImpl = fetch,
  rateLimit = null,
}) {
  if (!store) return json(503, { error: 'ruby_store', message: 'Ruby is not ready on this server yet.' })

  if (pathname === '/api/billing/webhook') {
    if (method !== 'POST') return json(405, { error: 'method' })
    const verified = await verifyStripeWebhook({
      rawBody,
      signatureHeader,
      secret: env.STRIPE_WEBHOOK_SECRET || '',
    })
    if (!verified.ok) return json(400, { error: verified.error })
    const applied = await applyBillingEvent({ event: verified.event, store, kv: listingsKv })
    return json(200, { received: true, ...applied })
  }

  if (method === 'OPTIONS') return json(204, {})

  const auth = await loadAuth({ cookieHeader, ip, secret, googleClientId, usage, accounts, secure, now })
  auth.cookieHeader = cookieHeader
  const config = publicRubyConfig(env)
  const preview = config.preview
  const id = bookId(auth, preview) || (preview ? `preview:${ip || 'local'}` : '')

  if (pathname === '/api/ruby/status' && method === 'GET') {
    const state = id ? withFreshPeriod(await store.read(id), now) : null
    const cap = rubyLiveSecondsCap(state, auth, env)
    return json(200, {
      ...config,
      signedIn: auth.signedIn,
      email: auth.email || '',
      subscribed: rubyAccessActive(state, auth, env),
      trialing: state?.subscriptionStatus === 'trialing',
      remainingSeconds: state ? remainingSeconds(state, cap, now) : cap,
      secondsUsed: state?.secondsUsed || 0,
      minutesPerMonth: state?.subscriptionStatus === 'trialing' && !(auth.signedIn && isRubyCompEmail(auth.email, env)) ? 5 : config.minutesPerMonth,
      dollarLimit: state?.dollarLimit || '',
      bedrooms: state?.bedrooms || '',
      boroughs: Array.isArray(state?.boroughs) ? state.boroughs : [],
      neighborhoods: state?.neighborhoods || '',
      inquiryCount: state?.inquiries?.filter((row) => row.status === 'queued').length || 0,
    }, auth.cookies)
  }

  if ((method === 'POST' || method === 'PUT') && !originOk(origin, requestOrigin)) {
    return json(403, { error: 'origin', message: 'That request did not come from LeasePath.' }, auth.cookies)
  }

  if (pathname === '/api/billing/checkout' && method === 'POST') {
    if (!auth.signedIn) return json(401, { error: 'sign_in_required', message: 'Sign in to start Ruby.' }, auth.cookies)
    if (body?.trialConsent !== true) {
      return json(400, { error: 'trial_consent_required', message: 'Confirm that the 72-hour free trial converts to $19/month unless you cancel before it ends.' }, auth.cookies)
    }
    const checkout = await createCheckoutSession({
      env,
      accountId: accountKey(auth.sub),
      email: auth.email,
      origin: requestOrigin,
      fetchImpl,
    })
    return json(checkout.status, checkout.json, auth.cookies)
  }

  if (pathname === '/api/billing/portal' && method === 'POST') {
    if (!auth.signedIn) return json(401, { error: 'sign_in_required', message: 'Sign in to manage Ruby.' }, auth.cookies)
    const state = await store.read(accountKey(auth.sub))
    const portal = await createPortalSession({
      env,
      customerId: state.stripeCustomerId,
      origin: requestOrigin,
      fetchImpl,
    })
    return json(portal.status, portal.json, auth.cookies)
  }

  if (pathname === '/api/ruby/prefs' && method === 'POST') {
    if (!id) return json(401, { error: 'sign_in_required', message: 'Sign in to save a dollar limit and bedroom size.' }, auth.cookies)
    if (prefsContainProgram(body)) {
      return json(400, { error: 'prefs', message: 'LeasePath stores only a dollar limit, bedroom size, and NYC neighborhoods.' }, auth.cookies)
    }
    const current = await store.read(id)
    const clean = sanitizePrefs({
      dollarLimit: body?.dollarLimit ?? body?.monthlyBudget ?? current.dollarLimit,
      bedrooms: body?.bedrooms ?? current.bedrooms,
      boroughs: Array.isArray(body?.boroughs) ? body.boroughs : current.boroughs,
      neighborhoods: body?.neighborhoods != null ? body.neighborhoods : current.neighborhoods,
    })
    if (!clean.dollarLimit || !clean.bedrooms) {
      return json(400, { error: 'prefs', message: 'Enter a dollar limit and bedroom size.' }, auth.cookies)
    }
    const state = await store.savePrefs(id, clean)
    return json(200, {
      ok: true,
      dollarLimit: state.dollarLimit,
      bedrooms: state.bedrooms,
      boroughs: state.boroughs || [],
      neighborhoods: state.neighborhoods || '',
    }, auth.cookies)
  }

  if (pathname === '/api/ruby/session-token' && method === 'POST') {
    if (rateLimit) {
      const allowed = await rateLimit()
      if (!allowed) return json(429, { error: 'rate_limited', message: 'Too many Ruby starts. Wait a minute and try again.' }, auth.cookies)
    }
    if (!preview && !auth.signedIn) {
      return json(401, { error: 'sign_in_required', message: 'Sign in to talk to Ruby.' }, auth.cookies)
    }
    if (!id) return json(401, { error: 'sign_in_required', message: 'Sign in to talk to Ruby.' }, auth.cookies)

    let state = withFreshPeriod(await store.read(id), now)
    const cap = rubyLiveSecondsCap(state, auth, env)
    if (state.activeSession?.startedAt) {
      const elapsed = Math.max(0, Math.floor((now.getTime() - Number(state.activeSession.startedAt)) / 1000))
      state = await store.addUsage(id, Math.min(elapsed, state.activeSession.capSeconds || elapsed), cap, now)
      state = withFreshPeriod(state, now)
    }
    const remaining = remainingSeconds(state, cap, now)

    if (!preview) {
      if (!rubyAccessActive(state, auth, env)) {
        return json(402, { error: 'subscription_required', message: 'Ruby is a paid plan. Open Pricing to start.', remainingSeconds: remaining }, auth.cookies)
      }
      if (remaining <= 0) {
        return json(402, { error: 'minutes_exhausted', message: 'This month\'s Ruby minutes are used up. They reset with the next billing period.', remainingSeconds: 0 }, auth.cookies)
      }
    }

    const maxSessionSeconds = Math.max(30, remaining || cap)
    await store.startSession(id, { startedAt: now.getTime(), capSeconds: maxSessionSeconds })

    if (!nuanceConfigured(env)) {
      return json(200, {
        preview: true,
        token: null,
        remainingSeconds: remaining || cap,
        maxSessionSeconds,
        message: 'Preview mode: Nuance Labs is not configured, so this is a labeled demo of Ruby, tools, and Approve.',
      }, auth.cookies)
    }

    const minted = await mintNuanceToken({
      env,
      endUserId: id.replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 128) || 'leasepath-user',
      fetchImpl,
    })
    if (!minted.ok) {
      await store.addUsage(id, 0, cap, now)
      return json(minted.status >= 400 ? minted.status : 502, {
        error: 'nuance',
        message: minted.message,
        nuance: minted.nuance || null,
      }, auth.cookies)
    }
    return json(200, {
      preview: false,
      token: minted.token,
      remainingSeconds: remaining,
      maxSessionSeconds,
      personaId: nuancePersonaId(env),
    }, auth.cookies)
  }

  if (pathname === '/api/ruby/usage' && method === 'POST') {
    if (!id) return json(401, { error: 'sign_in_required' }, auth.cookies)
    const state = withFreshPeriod(await store.read(id), now)
    const cap = rubyLiveSecondsCap(state, auth, env)
    const reported = Math.max(0, Math.floor(Number(body?.seconds) || 0))
    const started = Number(state.activeSession?.startedAt) || 0
    const wall = started ? Math.max(0, Math.floor((now.getTime() - started) / 1000) + 5) : reported
    const seconds = Math.min(reported || wall, wall, state.activeSession?.capSeconds || cap, remainingSeconds(state, cap, now) + (state.activeSession ? state.activeSession.capSeconds : 0))
    const next = await store.addUsage(id, seconds, cap, now)
    return json(200, { ok: true, secondsUsed: next.secondsUsed, remainingSeconds: remainingSeconds(next, cap, now) }, auth.cookies)
  }

  if (pathname === '/api/ruby/search' && method === 'POST') {
    if (!id) return json(401, { error: 'sign_in_required', message: 'Sign in to search with Ruby.' }, auth.cookies)
    if (rateLimit) {
      const allowed = await rateLimit()
      if (!allowed) return json(429, { error: 'rate_limited', message: 'Ruby is searching a lot right now. Wait a minute and try again.' }, auth.cookies)
    }
    if (prefsContainProgram(body)) {
      return json(400, { error: 'program', message: 'LeasePath searches only by monthly rent, bedrooms, and NYC neighborhoods.' }, auth.cookies)
    }
    const state = await store.read(id)
    const prefs = sanitizePrefs({
      dollarLimit: body.dollarLimit || body.monthlyBudget || state.dollarLimit,
      bedrooms: body.bedrooms || state.bedrooms,
      boroughs: Array.isArray(body.boroughs) ? body.boroughs : state.boroughs,
      neighborhoods: body.neighborhoods || state.neighborhoods,
    })
    if (prefs.dollarLimit && prefs.bedrooms) {
      await store.savePrefs(id, prefs)
    }
    const result = await searchApartments({
      listingsKv,
      dollarLimit: prefs.dollarLimit,
      bedrooms: prefs.bedrooms,
      boroughs: prefs.boroughs,
      neighborhoods: prefs.neighborhoods,
      pastedUrl: body.pastedUrl || '',
      pastedText: body.pastedText || '',
      apiKey: env.XAI_API_KEY || '',
      fetchImpl,
      live: body.live !== false,
      model: env.XAI_SEARCH_MODEL || '',
    })
    const status = result.ok ? 200 : (result.error === 'rate_limited' ? 429 : result.error === 'missing_key' || result.error === 'search_unavailable' ? 503 : 400)
    return json(status, result, auth.cookies)
  }

  if (pathname === '/api/ruby/inquiries' && method === 'GET') {
    if (!id) return json(401, { error: 'sign_in_required' }, auth.cookies)
    const state = await store.read(id)
    return json(200, { inquiries: (state.inquiries || []).map(publicInquiry) }, auth.cookies)
  }

  if (pathname === '/api/ruby/inquiries' && method === 'POST') {
    if (!id) return json(401, { error: 'sign_in_required', message: 'Sign in to queue an inquiry.' }, auth.cookies)
    if (prefsContainProgram(body)) {
      return json(400, { error: 'program', message: 'LeasePath does not store a program name.' }, auth.cookies)
    }
    const state = await store.read(id)
    let draft
    try {
      draft = draftInquiry({
        listingTitle: body.listingTitle,
        listingUrl: body.listingUrl,
        bedrooms: body.bedrooms || state.bedrooms,
        askingRent: body.askingRent,
        dollarLimit: body.dollarLimit || state.dollarLimit,
        note: body.note,
        mentionVoucher: body.mentionVoucher === true,
      })
    } catch {
      return json(400, { error: 'copy', message: 'That draft could not be written.' }, auth.cookies)
    }
    const inquiry = {
      id: crypto.randomUUID(),
      status: 'queued',
      listingTitle: String(body.listingTitle || 'Apartment').slice(0, 160),
      listingUrl: String(body.listingUrl || '').slice(0, 300),
      landlordEmail: String(body.landlordEmail || '').slice(0, 254),
      draft,
      createdAt: now.toISOString(),
      fromEmail: rubyFromEmail(env),
      sendMode: sendMode(env),
      approveTaps: 0,
    }
    await store.queueInquiry(id, inquiry)
    return json(200, { ok: true, inquiry: publicInquiry(inquiry), message: 'Draft queued. Nothing is sent until you tap Approve.' }, auth.cookies)
  }

  const approve = pathname.match(/^\/api\/ruby\/inquiries\/([0-9a-f-]{36})\/approve$/)
  if (approve && method === 'POST') {
    if (!id) return json(401, { error: 'sign_in_required' }, auth.cookies)
    if (body?.approve !== true) {
      return json(400, { error: 'approve_required', message: 'Tap Approve to send this inquiry.' }, auth.cookies)
    }
    const claimed = await store.claimInquiry(id, approve[1])
    if (!claimed.ok && claimed.error === 'missing') return json(404, { error: 'missing', message: 'That draft is not in your Approve queue.' }, auth.cookies)
    if (claimed.already) {
      return json(200, { ok: true, already: true, inquiry: publicInquiry(claimed.inquiry) }, auth.cookies)
    }
    const delivery = await deliverInquiry({ env, inquiry: claimed.inquiry, fetchImpl })
    const status = delivery.sent ? 'sent' : 'held'
    const state = await store.updateInquiry(id, approve[1], {
      status,
      decidedAt: now.toISOString(),
      holdReason: delivery.reason || '',
    })
    const inquiry = (state.inquiries || []).find((row) => row.id === approve[1])
    return json(200, {
      ok: true,
      already: false,
      inquiry: publicInquiry(inquiry),
      sent: delivery.sent,
      held: delivery.held,
      message: delivery.sent
        ? 'Inquiry sent from LeasePath.'
        : 'Approve recorded. Live send is off in this environment, so nothing left LeasePath.',
    }, auth.cookies)
  }

  const decline = pathname.match(/^\/api\/ruby\/inquiries\/([0-9a-f-]{36})\/decline$/)
  if (decline && method === 'POST') {
    if (!id) return json(401, { error: 'sign_in_required' }, auth.cookies)
    const state = await store.read(id)
    const row = (state.inquiries || []).find((item) => item.id === decline[1])
    if (!row) return json(404, { error: 'missing' }, auth.cookies)
    if (row.status !== 'queued') return json(200, { ok: true, inquiry: publicInquiry(row) }, auth.cookies)
    const next = await store.updateInquiry(id, decline[1], { status: 'declined', decidedAt: now.toISOString() })
    return json(200, { ok: true, inquiry: publicInquiry((next.inquiries || []).find((item) => item.id === decline[1])) }, auth.cookies)
  }

  return json(404, { error: 'not_found' }, auth.cookies)
}

export function isRubyPath(pathname) {
  return pathname.startsWith('/api/ruby/') || pathname.startsWith('/api/billing/')
}
