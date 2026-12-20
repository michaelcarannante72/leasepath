import assert from 'node:assert/strict'
import test from 'node:test'
import { handleRubyApi } from '../server/rubyApi.js'
import { createMemoryRubyStore } from '../server/rubyStore.js'
import { draftInquiry } from '../server/rubyInquiry.js'

const origin = 'http://localhost:5183'

const jars = new WeakMap()

function cookieJar(result) {
  return (result.cookies || []).map((cookie) => cookie.split(';')[0]).join('; ')
}

async function call(store, pathname, body = {}, env = {}) {
  const result = await handleRubyApi({
    method: 'POST',
    pathname,
    body,
    cookieHeader: jars.get(store) || '',
    origin,
    requestOrigin: origin,
    secret: 'test-secret',
    env: { RUBY_SEND_MODE: 'test', ...env },
    store,
    ip: 'preview',
  })
  const next = cookieJar(result)
  if (next) jars.set(store, next)
  return result
}

test('queue_inquiry stores a draft and does not send it', async () => {
  const store = createMemoryRubyStore()
  const queued = await call(store, '/api/ruby/inquiries', {
    listingTitle: 'Sunny 1BR',
    bedrooms: '1',
    dollarLimit: '2400',
    askingRent: 2300,
  })
  assert.equal(queued.status, 200)
  assert.equal(queued.json.inquiry.status, 'queued')
  assert.match(queued.json.message, /Nothing is sent until you tap Approve/)
  assert.match(queued.json.inquiry.draft, /Ruby, an AI assistant from LeasePath/)
  assert.match(queued.json.inquiry.draft, /DBA of Michael Carannante/)
  assert.doesNotMatch(queued.json.inquiry.draft, /HASA|CityFHEPS|Section 8/)
})

test('Approve is required, and a double tap sends at most once', async () => {
  const store = createMemoryRubyStore()
  const queued = await call(store, '/api/ruby/inquiries', { listingTitle: 'Sunny 1BR' })
  const id = queued.json.inquiry.id

  const missing = await call(store, `/api/ruby/inquiries/${id}/approve`, {})
  assert.equal(missing.status, 400)
  assert.equal(missing.json.error, 'approve_required')

  let sends = 0
  const first = await handleRubyApi({
    method: 'POST',
    pathname: `/api/ruby/inquiries/${id}/approve`,
    body: { approve: true },
    cookieHeader: jars.get(store) || '',
    origin,
    requestOrigin: origin,
    secret: 'test-secret',
    env: { RUBY_SEND_MODE: 'live', RESEND_API_KEY: 're_test', RUBY_FROM_EMAIL: 'ruby@leasepath.app' },
    store,
    ip: 'preview',
    fetchImpl: async () => {
      sends += 1
      return { ok: true }
    },
  })
  const refreshed = cookieJar(first)
  if (refreshed) jars.set(store, refreshed)
  // No landlord email is stored by default, so live mode still holds the send.
  assert.equal(first.status, 200)
  assert.equal(first.json.already, false)
  assert.equal(first.json.inquiry.status, 'held')

  const second = await call(store, `/api/ruby/inquiries/${id}/approve`, { approve: true })
  assert.equal(second.status, 200)
  assert.equal(second.json.already, true)
  assert.equal(sends, 0)
})

test('inquiry drafts never use the renter personal email as the From address', () => {
  const draft = draftInquiry({ listingTitle: 'Garden studio', dollarLimit: 2100, bedrooms: 'studio' })
  assert.match(draft, /Please reply to this LeasePath address/)
  assert.doesNotMatch(draft, /guaranteed|approved|eligible|qualify/i)
})
