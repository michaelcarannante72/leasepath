const STRIPE_API = 'https://api.stripe.com/v1'
const STRIPE_VERSION = '2026-12-16.endive'

function formBody(fields) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null || value === '') continue
    params.set(key, String(value))
  }
  return params
}

async function stripeRequest(secret, path, fields, fetchImpl = fetch) {
  const response = await fetchImpl(`${STRIPE_API}${path}`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${secret}`,
      'content-type': 'application/x-www-form-urlencoded',
      'stripe-version': STRIPE_VERSION,
    },
    body: formBody(fields),
  })
  const json = await response.json().catch(() => ({}))
  return { ok: response.ok, status: response.status, json }
}

function randomSuffix() {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz'
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return [...bytes].map((n) => alphabet[n % 26]).join('')
}

export async function createCheckoutSession({ env, accountId, email, origin, fetchImpl = fetch }) {
  const secret = String(env.STRIPE_SECRET_KEY || '').trim()
  const price = String(env.STRIPE_RUBY_PRICE_ID || '').trim()
  if (!secret || !price) {
    return { ok: false, status: 503, json: { error: 'billing_not_configured', message: 'Ruby checkout is not open on this server yet.' } }
  }
  const result = await stripeRequest(secret, '/checkout/sessions', {
    mode: 'subscription',
    'line_items[0][price]': price,
    'line_items[0][quantity]': '1',
    success_url: `${origin}/#/ruby?checkout=success`,
    cancel_url: `${origin}/#/pricing?checkout=cancel`,
    client_reference_id: accountId,
    customer_email: email || undefined,
    allow_promotion_codes: 'true',
    payment_method_collection: 'always',
    'subscription_data[trial_period_days]': '3',
    'metadata[account_id]': accountId,
    'subscription_data[metadata][account_id]': accountId,
    integration_identifier: `leasepath_ruby_${randomSuffix()}`,
  }, fetchImpl)
  if (!result.ok || !result.json?.url) {
    return { ok: false, status: 502, json: { error: 'checkout', message: 'Checkout could not start. Try again in a moment.' } }
  }
  return { ok: true, status: 200, json: { url: result.json.url, id: result.json.id } }
}

export async function createPortalSession({ env, customerId, origin, fetchImpl = fetch }) {
  const secret = String(env.STRIPE_SECRET_KEY || '').trim()
  if (!secret) {
    return { ok: false, status: 503, json: { error: 'billing_not_configured', message: 'The billing portal is not open on this server yet.' } }
  }
  if (!customerId) {
    return { ok: false, status: 400, json: { error: 'no_customer', message: 'No Ruby subscription is on this account yet.' } }
  }
  const result = await stripeRequest(secret, '/billing_portal/sessions', {
    customer: customerId,
    return_url: `${origin}/#/pricing`,
  }, fetchImpl)
  if (!result.ok || !result.json?.url) {
    return { ok: false, status: 502, json: { error: 'portal', message: 'The billing portal could not open. Try again in a moment.' } }
  }
  return { ok: true, status: 200, json: { url: result.json.url } }
}

function parseStripeSignature(header) {
  const parts = String(header || '').split(',').map((part) => part.trim())
  const timestamp = parts.find((part) => part.startsWith('t='))?.slice(2) || ''
  const signatures = parts.filter((part) => part.startsWith('v1=')).map((part) => part.slice(3))
  return { timestamp, signatures }
}

async function hmacHex(secret, payload) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function timingSafeEqual(a, b) {
  const left = String(a || '')
  const right = String(b || '')
  if (left.length !== right.length) return false
  let out = 0
  for (let i = 0; i < left.length; i += 1) out |= left.charCodeAt(i) ^ right.charCodeAt(i)
  return out === 0
}

export async function verifyStripeWebhook({ rawBody, signatureHeader, secret, now = Date.now() }) {
  if (!secret) return { ok: false, error: 'missing_secret' }
  const { timestamp, signatures } = parseStripeSignature(signatureHeader)
  if (!timestamp || !signatures.length) return { ok: false, error: 'bad_signature' }
  const age = Math.abs(now / 1000 - Number(timestamp))
  if (!Number.isFinite(age) || age > 300) return { ok: false, error: 'stale_signature' }
  const expected = await hmacHex(secret, `${timestamp}.${rawBody}`)
  if (!signatures.some((sig) => timingSafeEqual(sig, expected))) return { ok: false, error: 'bad_signature' }
  try {
    return { ok: true, event: JSON.parse(rawBody) }
  } catch {
    return { ok: false, error: 'bad_payload' }
  }
}

export function accountIdFromEvent(event) {
  const object = event?.data?.object || {}
  return String(
    object.client_reference_id ||
      object.metadata?.account_id ||
      object.subscription_details?.metadata?.account_id ||
      '',
  ).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80)
}

export async function applyBillingEvent({ event, store, kv = null }) {
  const type = event?.type || ''
  const object = event?.data?.object || {}
  let accountId = accountIdFromEvent(event)
  const customerId = String(object.customer || '')
  if (!accountId && customerId && kv) {
    try {
      accountId = String((await kv.get(`ruby:customer:${customerId}`)) || '')
    } catch {
      accountId = ''
    }
  }
  if (!accountId || !store) return { ok: true, ignored: true }
  if (customerId && kv) {
    try {
      await kv.put(`ruby:customer:${customerId}`, accountId)
    } catch {
      /* mapping is best-effort */
    }
  }

  if (type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded') {
    if (object.payment_status && object.payment_status !== 'paid' && object.payment_status !== 'no_payment_required') {
      return { ok: true, ignored: true }
    }
    const trialCheckout = object.payment_status === 'no_payment_required' || object.status === 'trialing'
    await store.setSubscription(accountId, {
      subscriptionStatus: trialCheckout ? 'trialing' : 'active',
      stripeCustomerId: String(object.customer || ''),
      stripeSubscriptionId: String(object.subscription || ''),
    })
    await store.resetPeriod(accountId)
    return { ok: true, accountId, status: trialCheckout ? 'trialing' : 'active' }
  }

  if (type === 'invoice.paid') {
    await store.setSubscription(accountId, { subscriptionStatus: 'active' })
    await store.resetPeriod(accountId)
    return { ok: true, accountId, status: 'active' }
  }

  if (type === 'customer.subscription.updated') {
    const status = object.status === 'trialing' ? 'trialing' : object.status === 'active' ? 'active' : object.status === 'past_due' ? 'past_due' : 'canceled'
    await store.setSubscription(accountId, {
      subscriptionStatus: status,
      stripeCustomerId: String(object.customer || ''),
      stripeSubscriptionId: String(object.id || ''),
    })
    if (status === 'active') await store.resetPeriod(accountId)
    return { ok: true, accountId, status }
  }

  if (type === 'customer.subscription.deleted' || type === 'invoice.payment_failed') {
    await store.setSubscription(accountId, { subscriptionStatus: type === 'invoice.payment_failed' ? 'past_due' : 'canceled' })
    return { ok: true, accountId, status: 'canceled' }
  }

  return { ok: true, ignored: true }
}

export async function signStripePayload(secret, rawBody, timestamp = Math.floor(Date.now() / 1000)) {
  const signature = await hmacHex(secret, `${timestamp}.${rawBody}`)
  return `t=${timestamp},v1=${signature}`
}
