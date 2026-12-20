import assert from 'node:assert/strict'
import test from 'node:test'
import { handleRubyApi } from '../server/rubyApi.js'
import { createMemoryRubyStore } from '../server/rubyStore.js'

const origin = 'http://localhost:5183'

function cookieJar(result) {
  return (result.cookies || []).map((cookie) => cookie.split(';')[0]).join('; ')
}

test('preview inquiries stay on the same guest after the cookie is refreshed', async () => {
  const store = createMemoryRubyStore()
  const first = await handleRubyApi({
    method: 'GET',
    pathname: '/api/ruby/status',
    origin,
    requestOrigin: origin,
    secret: 'test-secret',
    store,
    env: {},
  })
  const cookie = cookieJar(first)
  const queued = await handleRubyApi({
    method: 'POST',
    pathname: '/api/ruby/inquiries',
    body: { listingTitle: 'Preview apartment', bedrooms: '1' },
    cookieHeader: cookie,
    origin,
    requestOrigin: origin,
    secret: 'test-secret',
    store,
    env: {},
  })
  assert.equal(queued.status, 200)
  const nextCookie = cookieJar(queued) || cookie
  const listed = await handleRubyApi({
    method: 'GET',
    pathname: '/api/ruby/inquiries',
    cookieHeader: nextCookie,
    origin,
    requestOrigin: origin,
    secret: 'test-secret',
    store,
    env: {},
  })
  assert.equal(listed.status, 200)
  assert.equal(listed.json.inquiries.length, 1)
  assert.equal(listed.json.inquiries[0].listingTitle, 'Preview apartment')
})
