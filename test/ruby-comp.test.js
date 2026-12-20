import assert from 'node:assert/strict'
import test from 'node:test'
import { createMemoryAccounts, accountKey } from '../server/accounts.js'
import { handleApi } from '../server/api.js'
import { createCheckoutSession } from '../server/billing.js'
import { isRubyCompEmail, rubyCompEmails } from '../server/rubyConfig.js'
import { handleRubyApi } from '../server/rubyApi.js'
import { createMemoryRubyStore } from '../server/rubyStore.js'
import { createMemoryUsage } from '../server/usage.js'

const now = new Date('2026-12-20T15:00:00.000Z')
const origin = 'http://localhost:5183'
const NONCE = 'test-nonce-value-0123456789abcdef0123456789'

function cookieJar(result) {
  return (result.cookies || []).map((cookie) => cookie.split(';')[0]).join('; ')
}

async function signIn(email = 'Founder@Example.COM') {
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
    verifyToken: async () => ({ sub: 'comp-user', email, name: 'Founder' }),
    loadCerts: async () => [],
  })
  return { cookie: cookieJar(signed), id: accountKey('comp-user') }
}

function rubyCall(store, { pathname, method = 'POST', cookie = '', env = {}, fetchImpl } = {}) {
  return handleRubyApi({
    method,
    pathname,
    body: {},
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

test('RUBY_COMP_EMAILS matches signed-in emails case-insensitively', () => {
  const env = { RUBY_COMP_EMAILS: ' Founder@Example.COM, other@leasepath.app ' }
  assert.deepEqual(rubyCompEmails(env), ['founder@example.com', 'other@leasepath.app'])
  assert.equal(isRubyCompEmail('founder@example.com', env), true)
  assert.equal(isRubyCompEmail('FOUNDER@EXAMPLE.COM', env), true)
  assert.equal(isRubyCompEmail('renter@example.com', env), false)
  assert.equal(isRubyCompEmail('', env), false)
})

test('a RUBY_COMP_EMAILS account is treated as subscribed with the full monthly minutes', async () => {
  const store = createMemoryRubyStore()
  const { cookie } = await signIn('Founder@Example.COM')
  const env = {
    NUANCE_API_KEY: 'nk_test_key',
    RUBY_COMP_EMAILS: 'founder@example.com',
  }
  const status = await rubyCall(store, { pathname: '/api/ruby/status', method: 'GET', cookie, env })
  assert.equal(status.status, 200)
  assert.equal(status.json.subscribed, true)
  assert.equal(status.json.remainingSeconds, 1800)
  assert.equal(status.json.minutesPerMonth, 30)

  const started = await rubyCall(store, {
    pathname: '/api/ruby/session-token',
    cookie,
    env,
    fetchImpl: async () => ({
      ok: true,
      status: 201,
      json: async () => ({ token: 'st_comp_token', expires_at: '2026-12-20T16:00:00Z', warnings: [] }),
    }),
  })
  assert.equal(started.status, 200)
  assert.equal(started.json.token, 'st_comp_token')
  assert.equal(started.json.preview, false)
})

test('Stripe Checkout sessions allow promotion codes', async () => {
  let body = ''
  const result = await createCheckoutSession({
    env: { STRIPE_SECRET_KEY: 'sk_test', STRIPE_RUBY_PRICE_ID: 'price_ruby' },
    accountId: 'acct_1',
    email: 'founder@example.com',
    origin,
    fetchImpl: async (_url, options) => {
      body = String(options.body)
      return { ok: true, status: 200, json: async () => ({ url: 'https://checkout.stripe.com/c/pay/cs_test', id: 'cs_test' }) }
    },
  })
  assert.equal(result.ok, true)
  assert.match(body, /allow_promotion_codes=true/)
})
