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
  RUBY_WELCOME,
} from './rubyConfig.js'
import { nuanceSessionBody } from './rubyPrompt.js'
import { buildCallSummary, rubyMemoryPrompt, rubyOpeningInstructions, sanitizeMemoryListing, sanitizeTranscriptExcerpt } from './rubyMemory.js'
import { prefsContainProgram, remainingMinuteBreakdown, remainingSeconds, sanitizePrefs, withFreshPeriod } from './rubyStore.js'
import { searchApartments } from './rubySearch.js'
import { deliverInquiry, draftInquiry, publicInquiry } from './rubyInquiry.js'
import { deliverSummaryEmail, sanitizeCallSessionId } from './rubySummaryEmail.js'
import { applyBillingEvent, createCheckoutSession, createPortalSession, createTopupCheckoutSession, verifyStripeWebhook } from './billing.js'
import {
  callBodyHasProgram,
  draftCallQuestion,
  gatherAckTwiml,
  landlordCallTwiml,
  mapTwilioStatus,
  parseFormBody,
  placeTwilioCall,
  publicCall,
  publicSession,
  sanitizePhone,
  signCallToken,
  simulatedSummary,
  twilioCallMode,
  verifyCallToken,
} from './rubyCalls.js'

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

async function sendPostCallSummaryEmail({ store, bookId, session, auth, env, fetchImpl, now }) {
  if (!auth?.signedIn || !session?.id) return session
  if (typeof store.claimSummaryEmail !== 'function') return session
  try {
    const claimed = await store.claimSummaryEmail(bookId, session.id)
    if (claimed?.already) {
      const prior = claimed.session || session
      return {
        ...session,
        summaryEmailStatus: prior.summaryEmailStatus || session.summaryEmailStatus || '',
        summaryEmailTo: prior.summaryEmailTo || session.summaryEmailTo || '',
        summaryEmailSentAt: prior.summaryEmailSentAt || session.summaryEmailSentAt || '',
      }
    }
    const delivery = await deliverSummaryEmail({
      env,
      to: auth.email || '',
      session,
      fetchImpl,
    })
    const patch = {
      summaryEmailStatus: delivery.status,
      summaryEmailTo: delivery.to || auth.email || '',
      summaryEmailSentAt: delivery.status === 'sent' ? now.toISOString() : '',
    }
    if (typeof store.updateSession === 'function') {
      const state = await store.updateSession(bookId, session.id, patch)
      return (state.sessions || []).find((row) => row.id === session.id) || { ...session, ...patch }
    }
    return { ...session, ...patch }
  } catch {
    const patch = {
      summaryEmailStatus: 'failed',
      summaryEmailTo: auth.email || '',
      summaryEmailSentAt: '',
    }
    try {
      if (typeof store.updateSession === 'function') {
        const state = await store.updateSession(bookId, session.id, patch)
        return (state.sessions || []).find((row) => row.id === session.id) || { ...session, ...patch }
      }
    } catch {
      /* call-end still succeeds if the status write fails */
    }
    return { ...session, ...patch }
  }
}

function rubyLiveSecondsCap(state, auth, env) {
  if (auth?.signedIn && isRubyCompEmail(auth.email, env)) return rubySecondsCap(env)
  if (state?.subscriptionStatus === 'trialing') return rubyTrialSecondsCap()
  return rubySecondsCap(env)
}

async function mintNuanceToken({ env, endUserId, fetchImpl, memoryPrompt = '' }) {
  const response = await fetchImpl(`${NUANCE_API}/session-tokens`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.NUANCE_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(nuanceSessionBody({
      endUserId,
      personaId: nuancePersonaId(env),
      memoryPrompt,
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
  searchParams = null,
}) {
  if (!store) return json(503, { error: 'ruby_store', message: 'Ruby is not ready on this server yet.' })

  const query = searchParams instanceof URLSearchParams ? searchParams : new URLSearchParams(searchParams || '')

  if (pathname.startsWith('/api/ruby/twilio/')) {
    return handleTwilioWebhook({
      method,
      pathname,
      rawBody,
      query,
      store,
      secret,
      now,
      requestOrigin,
    })
  }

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
    const minutes = state ? remainingMinuteBreakdown(state, cap, now) : { remainingSeconds: cap, bonusSeconds: 0, baseSeconds: cap }
    const memoryPrompt = state ? rubyMemoryPrompt(state) : ''
    return json(200, {
      ...config,
      signedIn: auth.signedIn,
      email: auth.email || '',
      subscribed: rubyAccessActive(state, auth, env),
      trialing: state?.subscriptionStatus === 'trialing',
      remainingSeconds: minutes.remainingSeconds,
      bonusSeconds: minutes.bonusSeconds,
      baseSeconds: minutes.baseSeconds,
      secondsUsed: state?.secondsUsed || 0,
      minutesPerMonth: state?.subscriptionStatus === 'trialing' && !(auth.signedIn && isRubyCompEmail(auth.email, env)) ? 5 : config.minutesPerMonth,
      dollarLimit: state?.dollarLimit || '',
      bedrooms: state?.bedrooms || '',
      boroughs: Array.isArray(state?.boroughs) ? state.boroughs : [],
      neighborhoods: state?.neighborhoods || '',
      memorySummary: state?.memorySummary || '',
      lastListings: Array.isArray(state?.lastListings) ? state.lastListings : [],
      openingInstructions: rubyOpeningInstructions(memoryPrompt, RUBY_WELCOME),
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

  if (pathname === '/api/billing/topup' && method === 'POST') {
    if (!auth.signedIn) return json(401, { error: 'sign_in_required', message: 'Sign in to add Ruby minutes.' }, auth.cookies)
    const state = await store.read(accountKey(auth.sub))
    if (state?.subscriptionStatus !== 'active' && !(auth.signedIn && isRubyCompEmail(auth.email, env))) {
      return json(402, { error: 'subscription_required', message: 'Top-up packs are for the paid $19/month Ruby plan.' }, auth.cookies)
    }
    const checkout = await createTopupCheckoutSession({
      env,
      accountId: accountKey(auth.sub),
      email: auth.email,
      origin: requestOrigin,
      packId: body?.pack,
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
        return json(402, { error: 'minutes_exhausted', message: 'This month\'s Ruby minutes are used up. Add more time, or wait for the next billing period.', remainingSeconds: 0 }, auth.cookies)
      }
    }

    const maxSessionSeconds = Math.max(30, remaining || cap)
    const callSessionId = crypto.randomUUID()
    await store.startSession(id, { id: callSessionId, startedAt: now.getTime(), capSeconds: maxSessionSeconds })

    if (!nuanceConfigured(env)) {
      return json(200, {
        preview: true,
        token: null,
        remainingSeconds: remaining || cap,
        maxSessionSeconds,
        callSessionId,
        message: 'Preview mode: Nuance Labs is not configured, so this is a labeled demo of Ruby, tools, and Approve.',
      }, auth.cookies)
    }

    const memoryPrompt = rubyMemoryPrompt(state)
    const minted = await mintNuanceToken({
      env,
      endUserId: id.replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 128) || 'leasepath-user',
      fetchImpl,
      memoryPrompt,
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
      callSessionId,
      personaId: nuancePersonaId(env),
      openingInstructions: rubyOpeningInstructions(memoryPrompt, RUBY_WELCOME),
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

  if (pathname === '/api/ruby/sessions' && method === 'GET') {
    if (!id) return json(401, { error: 'sign_in_required' }, auth.cookies)
    const state = await store.read(id)
    return json(200, { sessions: (state.sessions || []).map(publicSession) }, auth.cookies)
  }

  if (pathname === '/api/ruby/sessions' && method === 'POST') {
    if (!id) return json(401, { error: 'sign_in_required', message: 'Sign in to save call notes.' }, auth.cookies)
    if (prefsContainProgram(body)) {
      return json(400, { error: 'program', message: 'LeasePath does not store a program name.' }, auth.cookies)
    }
    const prefs = sanitizePrefs(body)
    const listings = Array.isArray(body?.listings) ? body.listings.slice(0, 12).map(sanitizeMemoryListing) : []
    const current = await store.read(id)
    const mergedPrefs = sanitizePrefs({
      dollarLimit: prefs.dollarLimit || current.dollarLimit,
      bedrooms: prefs.bedrooms || current.bedrooms,
      boroughs: prefs.boroughs.length ? prefs.boroughs : current.boroughs,
      neighborhoods: prefs.neighborhoods || current.neighborhoods,
    })
    if (mergedPrefs.dollarLimit && mergedPrefs.bedrooms) {
      await store.savePrefs(id, mergedPrefs)
    }
    const summary = buildCallSummary({
      ...mergedPrefs,
      listings,
      message: body?.message,
      transcript: sanitizeTranscriptExcerpt(body?.transcript),
    })
    const sessionId = sanitizeCallSessionId(body?.sessionId || body?.callSessionId)
      || sanitizeCallSessionId(current.activeSession?.id)
      || crypto.randomUUID()
    const existing = (current.sessions || []).find((row) => row.id === sessionId)
    const session = {
      id: sessionId,
      startedAt: String(body?.startedAt || existing?.startedAt || now.toISOString()).slice(0, 40),
      endedAt: existing?.endedAt || now.toISOString(),
      dollarLimit: mergedPrefs.dollarLimit,
      bedrooms: mergedPrefs.bedrooms,
      boroughs: mergedPrefs.boroughs,
      neighborhoods: mergedPrefs.neighborhoods,
      listings,
      message: String(body?.message || '').slice(0, 240),
      summary,
      summaryEmailStatus: existing?.summaryEmailStatus || '',
      summaryEmailTo: existing?.summaryEmailTo || '',
      summaryEmailSentAt: existing?.summaryEmailSentAt || '',
    }
    if (body?.midCall) {
      await store.saveMemory(id, { summary, listings })
      return json(200, { ok: true, session: publicSession(session) }, auth.cookies)
    }
    await store.saveSession(id, session)
    const emailed = await sendPostCallSummaryEmail({
      store,
      bookId: id,
      session,
      auth,
      env,
      fetchImpl,
      now,
    })
    return json(200, { ok: true, session: publicSession(emailed) }, auth.cookies)
  }

  if (pathname === '/api/ruby/calls' && method === 'GET') {
    if (!id) return json(401, { error: 'sign_in_required' }, auth.cookies)
    const state = await store.read(id)
    return json(200, { calls: (state.calls || []).map(publicCall), callMode: twilioCallMode(env) }, auth.cookies)
  }

  if (pathname === '/api/ruby/calls' && method === 'POST') {
    if (!id) return json(401, { error: 'sign_in_required', message: 'Sign in to queue a landlord call.' }, auth.cookies)
    if (callBodyHasProgram(body)) {
      return json(400, { error: 'program', message: 'LeasePath does not store a program name.' }, auth.cookies)
    }
    const phone = sanitizePhone(body?.phone)
    if (!phone) return json(400, { error: 'phone', message: 'Enter a landlord or leasing office phone number.' }, auth.cookies)
    let question
    try {
      question = draftCallQuestion({
        question: body?.question,
        preset: body?.preset,
        mentionVoucher: body?.mentionVoucher === true,
      })
    } catch {
      return json(400, { error: 'copy', message: 'That call question could not be saved.' }, auth.cookies)
    }
    const call = {
      id: crypto.randomUUID(),
      status: 'pending',
      listingTitle: String(body?.listingTitle || 'Apartment').slice(0, 160),
      listingUrl: String(body?.listingUrl || '').slice(0, 300),
      phone,
      question,
      summary: '',
      duration: 0,
      createdAt: now.toISOString(),
      callMode: twilioCallMode(env),
      approveTaps: 0,
    }
    await store.queueCall(id, call)
    return json(200, { ok: true, call: publicCall(call), message: 'Call queued. Nothing dials until you tap Approve.' }, auth.cookies)
  }

  const approveCall = pathname.match(/^\/api\/ruby\/calls\/([0-9a-f-]{36})\/approve$/)
  if (approveCall && method === 'POST') {
    if (!id) return json(401, { error: 'sign_in_required' }, auth.cookies)
    if (body?.approve !== true) {
      return json(400, { error: 'approve_required', message: 'Tap Approve to place this call.' }, auth.cookies)
    }
    const claimed = await store.claimCall(id, approveCall[1])
    if (!claimed.ok && claimed.error === 'missing') return json(404, { error: 'missing', message: 'That call is not in your Approve queue.' }, auth.cookies)
    if (claimed.already) {
      return json(200, { ok: true, already: true, call: publicCall(claimed.call) }, auth.cookies)
    }
    const mode = twilioCallMode(env)
    if (mode !== 'live') {
      const summary = simulatedSummary(claimed.call)
      const state = await store.updateCall(id, approveCall[1], {
        status: 'simulated',
        decidedAt: now.toISOString(),
        summary,
        callMode: 'test',
        duration: 42,
      })
      const call = (state.calls || []).find((row) => row.id === approveCall[1])
      return json(200, {
        ok: true,
        already: false,
        call: publicCall(call),
        simulated: true,
        message: 'Approve recorded. Test Mode simulated the landlord call. No live call was placed.',
      }, auth.cookies)
    }
    const token = await signCallToken({ secret, callId: approveCall[1], bookId: id })
    const base = requestOrigin || 'https://leasepath.app'
    const qs = `id=${encodeURIComponent(approveCall[1])}&book=${encodeURIComponent(id)}&sig=${encodeURIComponent(token)}`
    const placed = await placeTwilioCall({
      env,
      call: claimed.call,
      twimlUrl: `${base}/api/ruby/twilio/twiml?${qs}`,
      statusUrl: `${base}/api/ruby/twilio/status?${qs}`,
      fetchImpl,
    })
    const status = placed.ok ? 'calling' : 'failed'
    const state = await store.updateCall(id, approveCall[1], {
      status,
      decidedAt: now.toISOString(),
      twilioSid: placed.sid || '',
      callMode: 'live',
      summary: placed.ok ? 'Ruby is calling the landlord or leasing office.' : 'The outbound call could not be placed.',
    })
    const call = (state.calls || []).find((row) => row.id === approveCall[1])
    return json(200, {
      ok: placed.ok,
      already: false,
      call: publicCall(call),
      simulated: false,
      message: placed.ok ? 'Ruby is calling the landlord now.' : 'Approve recorded, but the outbound call could not be placed.',
    }, auth.cookies)
  }

  const declineCall = pathname.match(/^\/api\/ruby\/calls\/([0-9a-f-]{36})\/decline$/)
  if (declineCall && method === 'POST') {
    if (!id) return json(401, { error: 'sign_in_required' }, auth.cookies)
    const state = await store.read(id)
    const row = (state.calls || []).find((item) => item.id === declineCall[1])
    if (!row) return json(404, { error: 'missing' }, auth.cookies)
    if (row.status !== 'pending') return json(200, { ok: true, call: publicCall(row) }, auth.cookies)
    const next = await store.updateCall(id, declineCall[1], { status: 'declined', decidedAt: now.toISOString() })
    return json(200, { ok: true, call: publicCall((next.calls || []).find((item) => item.id === declineCall[1])) }, auth.cookies)
  }

  return json(404, { error: 'not_found' }, auth.cookies)
}

function xmlResponse(status, xml) {
  return {
    status,
    raw: new Response(xml, {
      status,
      headers: { 'content-type': 'text/xml; charset=utf-8', 'cache-control': 'no-store' },
    }),
    cookies: [],
  }
}

async function handleTwilioWebhook({ method, pathname, rawBody, query, store, secret, now, requestOrigin = '' }) {
  if (method !== 'GET' && method !== 'POST') return json(405, { error: 'method' })
  const callId = String(query.get('id') || '')
  const bookId = String(query.get('book') || '')
  const sig = String(query.get('sig') || '')
  if (!callId || !bookId || !(await verifyCallToken({ secret, callId, bookId, sig }))) {
    return json(403, { error: 'sig', message: 'That call webhook could not be verified.' })
  }
  const state = await store.read(bookId)
  const call = (state.calls || []).find((row) => row.id === callId)
  if (!call) return json(404, { error: 'missing' })
  const form = parseFormBody(rawBody)
  void now
  const base = requestOrigin || 'https://leasepath.app'

  if (pathname === '/api/ruby/twilio/twiml') {
    const gatherUrl = `${base}/api/ruby/twilio/gather?id=${encodeURIComponent(callId)}&book=${encodeURIComponent(bookId)}&sig=${encodeURIComponent(sig)}`
    const recordUrl = `${base}/api/ruby/twilio/record?id=${encodeURIComponent(callId)}&book=${encodeURIComponent(bookId)}&sig=${encodeURIComponent(sig)}`
    return xmlResponse(200, landlordCallTwiml({ question: call.question, gatherUrl, recordUrl }))
  }

  if (pathname === '/api/ruby/twilio/gather' || pathname === '/api/ruby/twilio/record') {
    const speech = String(form.SpeechResult || form.TranscriptionText || '').trim()
    const recording = String(form.RecordingUrl || '').trim()
    const summary = speech
      ? `Landlord reply: ${speech}`.slice(0, 500)
      : recording
        ? 'The landlord left a recorded reply. Open the call log for the recording link.'
        : call.summary
    await store.updateCall(bookId, callId, {
      summary,
      recordingUrl: recording.slice(0, 300),
      status: call.status === 'failed' ? 'failed' : 'completed',
    })
    return xmlResponse(200, gatherAckTwiml())
  }

  if (pathname === '/api/ruby/twilio/status') {
    const mapped = mapTwilioStatus(form.CallStatus)
    const duration = Math.max(0, Math.floor(Number(form.CallDuration || form.Duration) || 0))
    const patch = {}
    if (mapped) patch.status = mapped
    if (duration) patch.duration = duration
    if (form.CallSid) patch.twilioSid = String(form.CallSid).slice(0, 64)
    if (Object.keys(patch).length) await store.updateCall(bookId, callId, patch)
    return json(200, { ok: true })
  }

  return json(404, { error: 'not_found' })
}

export function isRubyPath(pathname) {
  return pathname.startsWith('/api/ruby/') || pathname.startsWith('/api/billing/')
}
