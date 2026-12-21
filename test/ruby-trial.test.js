import assert from 'node:assert/strict'
import test from 'node:test'
import { createMemoryAccounts, accountKey } from '../server/accounts.js'
import { handleApi } from '../server/api.js'
import { applyBillingEvent, createCheckoutSession } from '../server/billing.js'
import { handleRubyApi } from '../server/rubyApi.js'
import { createMemoryRubyStore } from '../server/rubyStore.js'
import { createMemoryUsage } from '../server/usage.js'
import { readFileSync } from 'node:fs'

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
    verifyToken: async () => ({ sub: 'trial-user', email: 'renter@example.com', name: 'Renter' }),
    loadCerts: async () => [],
  })
  return { cookie: cookieJar(signed), id: accountKey('trial-user') }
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

test('Checkout starts a 3-day trial and always collects a payment method', async () => {
  let body = ''
  const result = await createCheckoutSession({
    env: { STRIPE_SECRET_KEY: 'sk_test', STRIPE_RUBY_PRICE_ID: 'price_1Uop1hIyyAFrubd1QFg15pOn' },
    accountId: 'acct_1',
    email: 'renter@example.com',
    origin,
    fetchImpl: async (_url, options) => {
      body = String(options.body)
      return { ok: true, status: 200, json: async () => ({ url: 'https://checkout.stripe.com/c/pay/cs_test', id: 'cs_test' }) }
    },
  })
  assert.equal(result.ok, true)
  assert.match(body, /subscription_data%5Btrial_period_days%5D=3|subscription_data\[trial_period_days\]=3/)
  assert.match(body, /payment_method_collection=always/)
  assert.match(body, /price_1Uop1hIyyAFrubd1QFg15pOn/)
})

test('checkout stays blocked until the renter ticks the trial consent box', async () => {
  const store = createMemoryRubyStore()
  const { cookie } = await signIn()
  const blocked = await rubyCall(store, {
    pathname: '/api/billing/checkout',
    cookie,
    body: {},
    env: { STRIPE_SECRET_KEY: 'sk_test', STRIPE_RUBY_PRICE_ID: 'price_ruby' },
  })
  assert.equal(blocked.status, 400)
  assert.equal(blocked.json.error, 'trial_consent_required')

  const opened = await rubyCall(store, {
    pathname: '/api/billing/checkout',
    cookie,
    body: { trialConsent: true },
    env: { STRIPE_SECRET_KEY: 'sk_test', STRIPE_RUBY_PRICE_ID: 'price_ruby' },
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({ url: 'https://checkout.stripe.com/c/pay/cs_test', id: 'cs_test' }),
    }),
  })
  assert.equal(opened.status, 200)
  assert.equal(opened.json.url, 'https://checkout.stripe.com/c/pay/cs_test')
})

test('trialing subscriptions get Ruby access with a 5 minute live-agent cap until the first paid invoice', async () => {
  const store = createMemoryRubyStore()
  const { cookie, id } = await signIn()
  await applyBillingEvent({
    event: {
      type: 'customer.subscription.updated',
      data: { object: { id: 'sub_trial', status: 'trialing', customer: 'cus_1', metadata: { account_id: id } } },
    },
    store,
  })
  const status = await rubyCall(store, { pathname: '/api/ruby/status', method: 'GET', cookie, env: { NUANCE_API_KEY: 'nk_test' } })
  assert.equal(status.json.subscribed, true)
  assert.equal(status.json.trialing, true)
  assert.equal(status.json.remainingSeconds, 300)
  assert.equal(status.json.minutesPerMonth, 5)

  await store.addUsage(id, 300, 300, now)
  const empty = await rubyCall(store, {
    pathname: '/api/ruby/session-token',
    cookie,
    env: { NUANCE_API_KEY: 'nk_test' },
  })
  assert.equal(empty.status, 402)
  assert.equal(empty.json.error, 'minutes_exhausted')

  await applyBillingEvent({
    event: {
      type: 'invoice.paid',
      data: { object: { metadata: { account_id: id }, customer: 'cus_1' } },
    },
    store,
  })
  const paid = await rubyCall(store, { pathname: '/api/ruby/status', method: 'GET', cookie, env: { NUANCE_API_KEY: 'nk_test' } })
  assert.equal(paid.json.trialing, false)
  assert.equal(paid.json.subscribed, true)
  assert.equal(paid.json.remainingSeconds, 1800)
  assert.equal(paid.json.minutesPerMonth, 30)
})

test('pricing requires affirmative trial consent and a cancel anytime control', () => {
  const page = readFileSync(new URL('../src/components/PricingPage.jsx', import.meta.url), 'utf8')
  assert.match(page, /Start Free Trial/)
  assert.match(page, /Cancel anytime/)
  assert.match(page, /I understand my 72-hour free trial automatically converts to \$19\/month unless I cancel before it ends/)
  assert.match(page, /automatically charged \$19\/month unless you cancel before the trial ends/)
  assert.match(page, /disabled=\{busy \|\| \(signedIn && !trialConsent\)\}/)
  const ruby = readFileSync(new URL('../src/components/RubyWorkspace.jsx', import.meta.url), 'utf8')
  assert.match(ruby, /Cancel anytime/)
})
