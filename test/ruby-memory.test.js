import assert from 'node:assert/strict'
import test from 'node:test'
import { createMemoryAccounts, accountKey } from '../server/accounts.js'
import { handleApi } from '../server/api.js'
import { handleRubyApi } from '../server/rubyApi.js'
import { buildCallSummary, rubyMemoryPrompt, rubyOpeningInstructions } from '../server/rubyMemory.js'
import { createMemoryRubyStore } from '../server/rubyStore.js'
import { createMemoryUsage } from '../server/usage.js'
import { nuanceSessionBody } from '../server/rubyPrompt.js'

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
    verifyToken: async () => ({ sub: 'memory-user', email: 'renter@example.com', name: 'Renter' }),
    loadCerts: async () => [],
  })
  return { cookie: cookieJar(signed), id: accountKey('memory-user') }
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

test('call summaries keep budget, bedrooms, neighborhoods, and listings without program names', () => {
  const summary = buildCallSummary({
    dollarLimit: '2800',
    bedrooms: '1',
    boroughs: ['Brooklyn'],
    neighborhoods: 'Park Slope',
    listings: [{ title: 'Sunny 1BR', rent: 2700, neighborhood: 'Park Slope' }],
    message: 'Found 1 apartment',
    transcript: [{ role: 'you', text: 'Look in Park Slope under 2800' }],
  })
  assert.match(summary, /\$2800/)
  assert.match(summary, /Park Slope/)
  assert.match(summary, /Sunny 1BR|\$2,700/)
  assert.doesNotMatch(summary, /HASA|CityFHEPS|Section 8|voucher/i)
})

test('ending a call persists memory and the next session injects it into Ruby', async () => {
  const store = createMemoryRubyStore()
  const { cookie, id } = await signIn()
  await store.setSubscription(id, { subscriptionStatus: 'active' })

  const saved = await rubyCall(store, {
    pathname: '/api/ruby/sessions',
    cookie,
    body: {
      dollarLimit: '3100',
      bedrooms: '1',
      boroughs: ['Brooklyn'],
      neighborhoods: 'Park Slope',
      listings: [{ title: 'Sunny 1BR', url: 'https://example.com/a', rent: 3000, neighborhood: 'Park Slope', address: '12 Garfield Place' }],
      message: 'Found 1 apartment',
      transcript: [{ role: 'you', text: 'I need a 1 bedroom in Park Slope' }],
    },
  })
  assert.equal(saved.status, 200)
  assert.match(saved.json.session.summary, /Park Slope/)

  const state = await store.read(id)
  assert.equal(state.dollarLimit, '3100')
  assert.equal(state.bedrooms, '1')
  assert.equal(state.lastListings[0].title, 'Sunny 1BR')
  assert.match(state.memorySummary, /Park Slope/)
  assert.equal(JSON.stringify(state).includes('CityFHEPS'), false)

  const status = await rubyCall(store, { pathname: '/api/ruby/status', method: 'GET', cookie })
  assert.equal(status.json.lastListings[0].address, '12 Garfield Place')
  assert.match(status.json.openingInstructions, /talked with you before/)
  assert.match(status.json.memorySummary, /Park Slope/)

  let payload = null
  const started = await rubyCall(store, {
    pathname: '/api/ruby/session-token',
    cookie,
    env: { NUANCE_API_KEY: 'nk_test_key' },
    fetchImpl: async (_url, options) => {
      payload = JSON.parse(options.body)
      return { ok: true, status: 201, json: async () => ({ token: 'st_memory', expires_at: '2026-12-20T16:00:00Z', warnings: [] }) }
    },
  })
  assert.equal(started.status, 200)
  assert.match(payload.personality.system_prompt, /Returning renter memory/)
  assert.match(payload.personality.system_prompt, /\$3100/)
  assert.match(payload.personality.system_prompt, /Park Slope/)
  assert.match(started.json.openingInstructions, /saved budget/)
})

test('memory prompt stays empty for a first-time renter and never stores a program name', () => {
  assert.equal(rubyMemoryPrompt({}), '')
  assert.match(rubyOpeningInstructions('', 'Hi, I am Ruby.'), /word for word/)
  const body = nuanceSessionBody({ endUserId: 'user-1', memoryPrompt: 'Saved monthly dollar limit: $2800.' })
  assert.match(body.personality.system_prompt, /Saved monthly dollar limit/)
  assert.doesNotMatch(body.personality.system_prompt, /HASA|CityFHEPS/)
})
