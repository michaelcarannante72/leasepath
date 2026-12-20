import assert from 'node:assert/strict'
import test from 'node:test'
import { createMemoryAccounts } from '../server/accounts.js'
import { handleApi } from '../server/api.js'
import { handleRubyApi } from '../server/rubyApi.js'
import { createMemoryRubyStore } from '../server/rubyStore.js'
import { createMemoryUsage } from '../server/usage.js'
import { accountKey } from '../server/accounts.js'

const now = new Date('2026-12-20T15:00:00.000Z')
const origin = 'http://localhost:5183'
const NONCE = 'test-nonce-value-0123456789abcdef0123456789'

function cookieJar(result) {
  return (result.cookies || []).map((cookie) => cookie.split(';')[0]).join('; ')
}

async function signIn() {
  const accounts = createMemoryAccounts()
  const signed = await handleApi({
    method: 'POST',
    pathname: '/api/auth/google',
    body: { credential: 'stub-token' },
    cookieHeader: `lp_nonce=${NONCE}`,
    origin,
    requestOrigin: origin,
    secret: 'test-secret',
    googleClientId: 'client-id',
    usage: createMemoryUsage(),
    accounts,
    now,
    verifyToken: async () => ({ sub: 'ruby-user', email: 'renter@example.com', name: 'Renter' }),
    loadCerts: async () => [],
  })
  return { accounts, cookie: cookieJar(signed), id: accountKey('ruby-user') }
}

function rubyCall(store, { pathname, method = 'POST', body = {}, cookie = '', env = {}, fetchImpl } = {}) {
  return handleRubyApi({
    method,
    pathname,
    body,
    cookieHeader: cookie,
    origin,
    requestOrigin: origin,
    secret: 'test-secret',
    googleClientId: 'client-id',
    usage: createMemoryUsage(),
    accounts: createMemoryAccounts(),
    now,
    env: { RUBY_MINUTES_PER_MONTH: '30', RUBY_PRICE_LABEL: '$19/month', ...env },
    store,
    fetchImpl,
  })
}

test('missing Nuance key returns labeled preview mode without calling Nuance', async () => {
  const store = createMemoryRubyStore()
  let called = false
  const result = await rubyCall(store, {
    pathname: '/api/ruby/session-token',
    env: {},
    fetchImpl: async () => {
      called = true
      return { ok: true, json: async () => ({ token: 'st_live' }) }
    },
  })
  assert.equal(result.status, 200)
  assert.equal(result.json.preview, true)
  assert.equal(result.json.token, null)
  assert.match(result.json.message, /Preview mode/)
  assert.equal(called, false)
})

test('live session tokens require sign-in, an active subscription, and remaining minutes', async () => {
  const store = createMemoryRubyStore()
  const env = { NUANCE_API_KEY: 'nk_test_key' }
  const unsigned = await rubyCall(store, { pathname: '/api/ruby/session-token', env })
  assert.equal(unsigned.status, 401)

  const { cookie, id } = await signIn()
  const unpaid = await rubyCall(store, { pathname: '/api/ruby/session-token', cookie, env })
  assert.equal(unpaid.status, 402)
  assert.equal(unpaid.json.error, 'subscription_required')

  await store.setSubscription(id, { subscriptionStatus: 'active' })
  await store.addUsage(id, 1800, 1800, now)
  const empty = await rubyCall(store, { pathname: '/api/ruby/session-token', cookie, env })
  assert.equal(empty.status, 402)
  assert.equal(empty.json.error, 'minutes_exhausted')
})

test('a paid subscriber with minutes left gets a Nuance session token and the API key stays server-side', async () => {
  const store = createMemoryRubyStore()
  const { cookie, id } = await signIn()
  await store.setSubscription(id, { subscriptionStatus: 'active' })
  let authHeader = ''
  let payload = null
  const result = await rubyCall(store, {
    pathname: '/api/ruby/session-token',
    cookie,
    env: { NUANCE_API_KEY: 'nk_test_key' },
    fetchImpl: async (url, options) => {
      authHeader = options.headers.authorization
      payload = JSON.parse(options.body)
      assert.equal(url, 'https://api.nuancelabs.ai/session-tokens')
      return { ok: true, status: 201, json: async () => ({ token: 'st_live_token', expires_at: '2026-12-20T16:00:00Z', warnings: [] }) }
    },
  })
  assert.equal(result.status, 200)
  assert.equal(result.json.token, 'st_live_token')
  assert.equal(result.json.preview, false)
  assert.equal(authHeader, 'Bearer nk_test_key')
  assert.equal(JSON.stringify(result.json).includes('nk_test_key'), false)
  assert.equal(payload.personality.persona_id, 'mira')
  assert.match(payload.personality.system_prompt, /You are Ruby/)
  assert.equal(payload.interface_setup.delegation.type, 'responses')
  assert.equal(payload.interface_setup.delegation.responses.model, 'default')
  assert.equal(payload.max_session_seconds, undefined)
  assert.equal(result.json.maxSessionSeconds <= 1800, true)
})

test('NUANCE_PERSONA_ID is sent on the session token, and a Nuance error is returned instead of preview', async () => {
  const store = createMemoryRubyStore()
  const { cookie, id } = await signIn()
  await store.setSubscription(id, { subscriptionStatus: 'active' })
  let payload = null
  const failed = await rubyCall(store, {
    pathname: '/api/ruby/session-token',
    cookie,
    env: { NUANCE_API_KEY: 'nk_test_key', NUANCE_PERSONA_ID: 'custom-face' },
    fetchImpl: async (_url, options) => {
      payload = JSON.parse(options.body)
      return {
        ok: false,
        status: 400,
        json: async () => ({ code: 'persona_unavailable', detail: 'That persona is not available.' }),
      }
    },
  })
  assert.equal(payload.personality.persona_id, 'custom-face')
  assert.equal(failed.status, 400)
  assert.equal(failed.json.preview, undefined)
  assert.match(failed.json.message, /persona_unavailable/)
  assert.match(failed.json.message, /That persona is not available/)
})

test('status exposes the confirmed $19/month and 30 minute defaults', async () => {
  const store = createMemoryRubyStore()
  const result = await rubyCall(store, { pathname: '/api/ruby/status', method: 'GET' })
  assert.equal(result.status, 200)
  assert.equal(result.json.priceLabel, '$19/month')
  assert.equal(result.json.minutesPerMonth, 30)
  assert.equal(result.json.secondsCap, 1800)
})
