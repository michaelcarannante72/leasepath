import assert from 'node:assert/strict'
import test from 'node:test'
import { handleRubyApi } from '../server/rubyApi.js'
import { createMemoryRubyStore } from '../server/rubyStore.js'
import {
  AI_DISCLOSURE,
  draftCallQuestion,
  landlordCallTwiml,
  sanitizePhone,
  signCallToken,
  twilioCallMode,
} from '../server/rubyCalls.js'
import { RUBY_TOOLS } from '../server/rubyPrompt.js'

const origin = 'http://localhost:5183'
const jars = new WeakMap()
const books = new WeakMap()

function trackStore(store) {
  const proxy = new Proxy(store, {
    get(target, prop) {
      const value = target[prop]
      if (typeof value !== 'function') return value
      return (id, ...args) => {
        books.set(proxy, id)
        return value(id, ...args)
      }
    },
  })
  return proxy
}

function cookieJar(result) {
  return (result.cookies || []).map((cookie) => cookie.split(';')[0]).join('; ')
}

async function call(store, pathname, body = {}, env = {}, extra = {}) {
  const result = await handleRubyApi({
    method: extra.method || 'POST',
    pathname,
    body,
    rawBody: extra.rawBody || '',
    searchParams: extra.searchParams,
    cookieHeader: jars.get(store) || '',
    origin: extra.origin ?? origin,
    requestOrigin: origin,
    secret: 'test-secret',
    env: { TWILIO_CALL_MODE: 'test', ...env },
    store,
    ip: 'preview',
    fetchImpl: extra.fetchImpl,
  })
  const next = cookieJar(result)
  if (next) jars.set(store, next)
  return result
}

test('queue_landlord_call is a live Ruby tool and never places the call itself', () => {
  const tool = RUBY_TOOLS.find((item) => item.name === 'queue_landlord_call')
  assert.ok(tool)
  assert.match(tool.description, /Never place the call/)
})

test('queueing a landlord call stores Pending Approval and does not dial', async () => {
  const store = createMemoryRubyStore()
  const queued = await call(store, '/api/ruby/calls', {
    listingTitle: 'Sunny 1BR',
    phone: '212-555-0199',
    question: 'Is this unit still available?',
  })
  assert.equal(queued.status, 200)
  assert.equal(queued.json.call.status, 'pending')
  assert.equal(queued.json.call.statusLabel, 'Pending Approval')
  assert.equal(queued.json.call.phone, '+12125550199')
  assert.match(queued.json.message, /Nothing dials until you tap Approve/)
})

test('Approve is required, and a double tap places at most one simulated call', async () => {
  const store = createMemoryRubyStore()
  const queued = await call(store, '/api/ruby/calls', {
    listingTitle: 'Sunny 1BR',
    phone: '2125550199',
    preset: 'pets',
  })
  const id = queued.json.call.id
  const missing = await call(store, `/api/ruby/calls/${id}/approve`, {})
  assert.equal(missing.status, 400)
  assert.equal(missing.json.error, 'approve_required')

  const first = await call(store, `/api/ruby/calls/${id}/approve`, { approve: true })
  assert.equal(first.status, 200)
  assert.equal(first.json.already, false)
  assert.equal(first.json.call.status, 'simulated')
  assert.equal(first.json.call.statusLabel, 'Test Mode Simulated')
  assert.match(first.json.call.summary, /Test Mode/)

  const second = await call(store, `/api/ruby/calls/${id}/approve`, { approve: true })
  assert.equal(second.status, 200)
  assert.equal(second.json.already, true)
  assert.equal(second.json.call.status, 'simulated')
})

test('live Twilio mode posts the Calls.json payload only after Approve', async () => {
  const store = createMemoryRubyStore()
  const queued = await call(store, '/api/ruby/calls', {
    listingTitle: 'Sunny 1BR',
    phone: '+12125550199',
    question: 'What viewing times are available?',
  })
  const id = queued.json.call.id
  let posted = null
  const live = await call(store, `/api/ruby/calls/${id}/approve`, { approve: true }, {
    TWILIO_CALL_MODE: 'live',
    TWILIO_ACCOUNT_SID: 'ACxxxxxxxx',
    TWILIO_API_KEY_SID: 'SKxxxxxxxx',
    TWILIO_AUTH_TOKEN: 'token',
    TWILIO_PHONE_NUMBER: '+12125550000',
  }, {
    fetchImpl: async (url, init) => {
      posted = { url, init }
      return { ok: true, json: async () => ({ sid: 'CAxxxxxxxx', status: 'queued' }) }
    },
  })
  assert.equal(live.status, 200)
  assert.equal(live.json.call.status, 'calling')
  assert.match(posted.url, /Accounts\/ACxxxxxxxx\/Calls\.json/)
  assert.match(posted.init.headers.authorization, /^Basic /)
  assert.match(posted.init.body, /To=%2B12125550199/)
  assert.match(decodeURIComponent(posted.init.body), /\/api\/ruby\/twilio\/twiml/)
  assert.match(posted.init.body, /StatusCallback=/)
})

test('TwiML includes the AI disclosure and the approved question', () => {
  const xml = landlordCallTwiml({
    question: 'Does this apartment accept pets?',
    gatherUrl: 'https://leasepath.app/api/ruby/twilio/gather',
    recordUrl: 'https://leasepath.app/api/ruby/twilio/record',
  })
  assert.match(xml, /<Response>/)
  assert.match(xml, /Hello, I am Ruby, an AI assistant calling on behalf of a prospective renter through LeasePath/)
  assert.match(xml, /Does this apartment accept pets/)
  assert.match(xml, /<Gather /)
  assert.match(xml, /<Record /)
  assert.equal(xml.includes(AI_DISCLOSURE.slice(0, 24)), true)
})

test('the server rejects voucher program names on call queue', async () => {
  const store = createMemoryRubyStore()
  const refused = await call(store, '/api/ruby/calls', {
    listingTitle: 'Sunny 1BR',
    phone: '2125550199',
    question: 'Do you take CityFHEPS?',
  })
  assert.equal(refused.status, 400)
  assert.equal(refused.json.error, 'program')
})

test('Twilio TwiML webhook returns disclosure after a signed lookup', async () => {
  const inner = createMemoryRubyStore()
  const store = trackStore(inner)
  const queued = await call(store, '/api/ruby/calls', {
    listingTitle: 'Sunny 1BR',
    phone: '2125550199',
    question: 'Is this unit still available?',
  })
  const id = queued.json.call.id
  const stateId = books.get(store)
  const sig = await signCallToken({ secret: 'test-secret', callId: id, bookId: stateId })
  const twiml = await handleRubyApi({
    method: 'POST',
    pathname: '/api/ruby/twilio/twiml',
    rawBody: 'CallSid=CAxxxx',
    searchParams: new URLSearchParams({ id, book: stateId, sig }),
    store,
    secret: 'test-secret',
    requestOrigin: origin,
  })
  assert.equal(twiml.status, 200)
  const xml = await twiml.raw.text()
  assert.match(xml, /AI assistant calling on behalf of a prospective renter/)
})

test('call mode stays in test when Twilio secrets are missing', () => {
  assert.equal(twilioCallMode({}), 'test')
  assert.equal(twilioCallMode({ TWILIO_CALL_MODE: 'live' }), 'test')
  assert.equal(sanitizePhone('(212) 555-0199'), '+12125550199')
  assert.match(draftCallQuestion({ preset: 'pets' }), /pets/i)
})

test('sessions persist apartments found on a Ruby call', async () => {
  const store = createMemoryRubyStore()
  const saved = await call(store, '/api/ruby/sessions', {
    dollarLimit: '2800',
    bedrooms: '1',
    listings: [{ title: 'Sunny 1BR', url: 'https://example.com/a', rent: 2700 }],
    message: 'Found 1 apartment',
  })
  assert.equal(saved.status, 200)
  const listed = await call(store, '/api/ruby/sessions', {}, {}, { method: 'GET' })
  assert.equal(listed.json.sessions.length, 1)
  assert.equal(listed.json.sessions[0].listings[0].title, 'Sunny 1BR')
})
