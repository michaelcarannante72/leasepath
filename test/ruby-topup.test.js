import assert from 'node:assert/strict'
import test from 'node:test'
import { createMemoryAccounts, accountKey } from '../server/accounts.js'
import { handleApi } from '../server/api.js'
import { applyBillingEvent, createTopupCheckoutSession } from '../server/billing.js'
import { handleRubyApi } from '../server/rubyApi.js'
import { createMemoryRubyStore, remainingSeconds } from '../server/rubyStore.js'
import { createMemoryUsage } from '../server/usage.js'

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
    verifyToken: async () => ({ sub: 'topup-user', email: 'renter@example.com', name: 'Renter' }),
    loadCerts: async () => [],
  })
  return { cookie: cookieJar(signed), id: accountKey('topup-user') }
}

function rubyCall(store, { pathname, method = 'POST', body = {}, cookie = '', env = {} } = {}) {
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
    env: { RUBY_MINUTES_PER_MONTH: '30', STRIPE_SECRET_KEY: 'sk_test', ...env },
    store,
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({ url: 'https://checkout.stripe.com/c/pay/cs_topup', id: 'cs_topup' }),
    }),
  })
}

test('top-up checkout uses payment mode and inline price data', async () => {
  let body = ''
  const result = await createTopupCheckoutSession({
    env: { STRIPE_SECRET_KEY: 'sk_test' },
    accountId: 'acct_1',
    email: 'renter@example.com',
    origin,
    packId: 'plus15',
    fetchImpl: async (_url, options) => {
      body = String(options.body)
      return { ok: true, status: 200, json: async () => ({ url: 'https://checkout.stripe.com/c/pay/cs_topup', id: 'cs_topup' }) }
    },
  })
  assert.equal(result.ok, true)
  assert.match(body, /mode=payment/)
  assert.match(body, /unit_amount%5D=900|unit_amount\]=900/)
  assert.match(body, /ruby_topup/)
  assert.doesNotMatch(body, /STRIPE_RUBY_PRICE_ID|price_ruby/)
})

test('paid subscribers can start a top-up checkout', async () => {
  const store = createMemoryRubyStore()
  const { cookie, id } = await signIn()
  await store.setSubscription(id, { subscriptionStatus: 'active' })
  const opened = await rubyCall(store, {
    pathname: '/api/billing/topup',
    cookie,
    body: { pack: 'plus30' },
  })
  assert.equal(opened.status, 200)
  assert.equal(opened.json.url, 'https://checkout.stripe.com/c/pay/cs_topup')
})

test('webhook credits bonus minutes once per checkout session and they survive a monthly reset', async () => {
  const store = createMemoryRubyStore()
  const { id } = await signIn()
  await store.setSubscription(id, { subscriptionStatus: 'active' })
  await store.addUsage(id, 1800, 1800, now)
  assert.equal(remainingSeconds(await store.read(id), 1800, now), 0)

  const event = {
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_topup_1',
        mode: 'payment',
        payment_status: 'paid',
        client_reference_id: id,
        metadata: { account_id: id, kind: 'ruby_topup', pack: 'plus15', minutes: '15' },
      },
    },
  }
  const first = await applyBillingEvent({ event, store })
  assert.equal(first.topup, true)
  assert.equal(first.already, false)
  assert.equal(remainingSeconds(await store.read(id), 1800, now), 900)

  const retry = await applyBillingEvent({ event, store })
  assert.equal(retry.already, true)
  assert.equal(remainingSeconds(await store.read(id), 1800, now), 900)

  await store.resetPeriod(id, now)
  const afterReset = await store.read(id)
  assert.equal(afterReset.secondsUsed, 0)
  assert.equal(afterReset.bonusSeconds, 900)
  assert.equal(remainingSeconds(afterReset, 1800, now), 2700)
})
