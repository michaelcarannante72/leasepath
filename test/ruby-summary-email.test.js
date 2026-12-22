import assert from 'node:assert/strict'
import test from 'node:test'
import { createMemoryAccounts, accountKey } from '../server/accounts.js'
import { handleApi } from '../server/api.js'
import { policyHtml } from '../server/policyPages.js'
import { handleRubyApi } from '../server/rubyApi.js'
import { createMemoryRubyStore } from '../server/rubyStore.js'
import {
  SUMMARY_EMAIL_HUB_URL,
  SUMMARY_EMAIL_SUBJECT,
  buildSummaryEmail,
  deliverSummaryEmail,
  formatRent,
} from '../server/rubySummaryEmail.js'
import { SITE_PAGES } from '../src/sitePages.js'
import { createMemoryUsage } from '../server/usage.js'

const now = new Date('2026-12-22T15:00:00.000Z')
const origin = 'http://localhost:5183'
const NONCE = 'test-nonce-value-0123456789abcdef0123456789'
const BANNED = /\b(guaranteed|approved|eligible|qualify)\b/i
const PROGRAMS = /\b(hasa|cityfheps|city\s*fheps|section\s*8|fheps|housing\s+voucher|voucher)\b/i

const sampleSession = {
  dollarLimit: '2800',
  bedrooms: '1',
  boroughs: ['Brooklyn'],
  neighborhoods: 'Park Slope',
  summary: 'Looked at a 1 bedroom near Prospect Park.',
  listings: [{
    title: 'Sunny 1BR',
    address: '12 Garfield Place',
    url: 'https://example.com/garfield',
    rent: 2600,
    bedrooms: '1',
    neighborhood: 'Park Slope',
    borough: 'Brooklyn',
    sqft: 650,
  }],
}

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
    verifyToken: async () => ({ sub: 'summary-user', email: 'renter@example.com', name: 'Renter' }),
    loadCerts: async () => [],
  })
  return { cookie: cookieJar(signed), id: accountKey('summary-user') }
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
    env: { RUBY_MINUTES_PER_MONTH: '30', RUBY_PRICE_LABEL: '$19/month', RUBY_SEND_MODE: 'test', ...env },
    store,
    fetchImpl,
  })
}

test('summary email formats rent, listing links, next steps, and an AI disclosure', () => {
  assert.equal(formatRent(2600), '$2,600/mo')
  const email = buildSummaryEmail(sampleSession)
  assert.equal(email.subject, SUMMARY_EMAIL_SUBJECT)
  for (const body of [email.text, email.html]) {
    assert.match(body, /\$2,600\/mo/)
    assert.match(body, /12 Garfield Place/)
    assert.match(body, /Park Slope/)
    assert.match(body, /1 bed/)
    assert.match(body, /650 sq ft/)
    assert.match(body, /https:\/\/example.com\/garfield/)
    assert.match(body, /Open each link to confirm current availability and terms/)
    assert.match(body, /Next steps/)
    assert.match(body, /Ruby Hub/)
    assert.match(body, /https:\/\/leasepath\.app\/#\/ruby-hub/)
    assert.match(body, /Ruby is an AI assistant/)
    assert.match(body, /\$2,800\/mo/)
    assert.doesNotMatch(body, BANNED)
    assert.doesNotMatch(body, PROGRAMS)
  }
  assert.equal(SUMMARY_EMAIL_HUB_URL, 'https://leasepath.app/#/ruby-hub')
})

test('a short call with no apartments still gets a recap and next steps', () => {
  const email = buildSummaryEmail({
    dollarLimit: '2400',
    bedrooms: 'studio',
    boroughs: ['Queens'],
    neighborhoods: 'Astoria',
    listings: [],
    summary: 'Talked through the rent limit and neighborhoods.',
  })
  for (const body of [email.text, email.html]) {
    assert.match(body, /did not pull apartments|No apartments were pulled/)
    assert.match(body, /Next steps/)
    assert.match(body, /Astoria|Queens/)
    assert.doesNotMatch(body, /Apartments discussed:\n1\./)
    assert.doesNotMatch(body, BANNED)
    assert.doesNotMatch(body, PROGRAMS)
  }
})

test('program names and banned compliance words never land in the summary email', () => {
  const email = buildSummaryEmail({
    dollarLimit: '3000',
    bedrooms: '2',
    neighborhoods: 'Harlem CityFHEPS',
    listings: [{
      title: 'HASA studio guaranteed',
      address: 'Section 8 special',
      url: 'https://example.com/x',
      rent: 2100,
      neighborhood: 'voucher block',
    }],
    summary: 'You qualify and are eligible and approved.',
  })
  const blob = `${email.subject}\n${email.text}\n${email.html}`
  assert.doesNotMatch(blob, BANNED)
  assert.doesNotMatch(blob, PROGRAMS)
})

test('Resend delivery runs when RESEND_API_KEY is set, even if landlord send mode is test', async () => {
  let posted = null
  const result = await deliverSummaryEmail({
    env: {
      RUBY_SEND_MODE: 'test',
      RESEND_API_KEY: 're_test',
      RUBY_FROM_EMAIL: 'ruby@leasepath.app',
    },
    to: 'renter@example.com',
    session: sampleSession,
    fetchImpl: async (url, options) => {
      posted = { url, options, body: JSON.parse(options.body) }
      return { ok: true }
    },
  })
  assert.equal(result.status, 'sent')
  assert.equal(posted.url, 'https://api.resend.com/emails')
  assert.equal(posted.body.to[0], 'renter@example.com')
  assert.match(posted.body.from, /ruby@leasepath\.app/)
  assert.equal(posted.body.subject, SUMMARY_EMAIL_SUBJECT)
  assert.match(posted.body.html, /\$2,600\/mo/)
  assert.match(posted.body.text, /Open Ruby Hub/)
})

test('missing RESEND_API_KEY skips the HTTP call and records skipped_no_api_key', async () => {
  let called = 0
  const result = await deliverSummaryEmail({
    env: { RUBY_SEND_MODE: 'live', RUBY_FROM_EMAIL: 'ruby@leasepath.app' },
    to: 'renter@example.com',
    session: sampleSession,
    fetchImpl: async () => {
      called += 1
      return { ok: true }
    },
  })
  assert.equal(result.status, 'skipped_no_api_key')
  assert.equal(called, 0)
})

test('ending a signed-in Ruby call emails once per session id', async () => {
  const store = createMemoryRubyStore()
  const { cookie, id } = await signIn()
  await store.setSubscription(id, { subscriptionStatus: 'active' })
  const sessionId = 'call-session-1'
  let sends = 0
  const fetchImpl = async (url) => {
    if (String(url).includes('api.resend.com')) sends += 1
    return { ok: true, json: async () => ({}) }
  }
  const body = {
    sessionId,
    dollarLimit: '2800',
    bedrooms: '1',
    boroughs: ['Brooklyn'],
    neighborhoods: 'Park Slope',
    listings: sampleSession.listings,
    message: 'Found 1 apartment',
  }
  const env = { RESEND_API_KEY: 're_live', RUBY_SEND_MODE: 'test', RUBY_FROM_EMAIL: 'ruby@leasepath.app' }

  const first = await rubyCall(store, { pathname: '/api/ruby/sessions', cookie, body, env, fetchImpl })
  assert.equal(first.status, 200)
  assert.equal(first.json.session.summaryEmailStatus, 'sent')
  assert.equal(first.json.session.summaryEmailTo, 'renter@example.com')
  assert.ok(first.json.session.summaryEmailSentAt)
  assert.equal(sends, 1)

  const second = await rubyCall(store, { pathname: '/api/ruby/sessions', cookie, body, env, fetchImpl })
  assert.equal(second.status, 200)
  assert.equal(second.json.session.id, sessionId)
  assert.equal(second.json.session.summaryEmailStatus, 'sent')
  assert.equal(sends, 1)

  const state = await store.read(id)
  assert.equal(state.sessions.length, 1)
  assert.equal(state.sessions[0].summaryEmailStatus, 'sent')
  assert.equal(state.summaryEmailClaims.includes(sessionId), true)
})

test('call-end still succeeds and records skipped_no_api_key when Resend is not configured', async () => {
  const store = createMemoryRubyStore()
  const { cookie, id } = await signIn()
  await store.setSubscription(id, { subscriptionStatus: 'active' })
  let sends = 0
  const saved = await rubyCall(store, {
    pathname: '/api/ruby/sessions',
    cookie,
    env: { RUBY_SEND_MODE: 'test' },
    fetchImpl: async () => {
      sends += 1
      return { ok: true }
    },
    body: {
      sessionId: 'call-session-skip',
      dollarLimit: '2500',
      bedrooms: '1',
      listings: [],
      message: 'Short call',
    },
  })
  assert.equal(saved.status, 200)
  assert.equal(saved.json.ok, true)
  assert.equal(saved.json.session.summaryEmailStatus, 'skipped_no_api_key')
  assert.equal(sends, 0)
  const listed = await rubyCall(store, { pathname: '/api/ruby/sessions', method: 'GET', cookie })
  assert.equal(listed.json.sessions[0].summaryEmailStatus, 'skipped_no_api_key')
})

test('a mid-call memory save does not send a summary email', async () => {
  const store = createMemoryRubyStore()
  const { cookie, id } = await signIn()
  await store.setSubscription(id, { subscriptionStatus: 'active' })
  let sends = 0
  const saved = await rubyCall(store, {
    pathname: '/api/ruby/sessions',
    cookie,
    env: { RESEND_API_KEY: 're_live' },
    fetchImpl: async () => {
      sends += 1
      return { ok: true }
    },
    body: {
      midCall: true,
      sessionId: 'call-session-mid',
      dollarLimit: '2500',
      bedrooms: '1',
      listings: sampleSession.listings,
    },
  })
  assert.equal(saved.status, 200)
  assert.equal(sends, 0)
  const state = await store.read(id)
  assert.equal((state.sessions || []).length, 0)
})

test('the Privacy Notice discloses Ruby memory, summary emails, Resend, and the December 22, 2026 date', () => {
  const privacy = SITE_PAGES.find((page) => page.slug === 'privacy').body
  assert.match(privacy, /December 22, 2026/)
  assert.match(privacy, /short summary of that call/)
  assert.match(privacy, /monthly rent limit, bedroom count, and NYC neighborhoods or boroughs/)
  assert.match(privacy, /recent apartment links/)
  assert.match(privacy, /Housing-assistance and voucher program names are not stored on LeasePath servers/)
  assert.match(privacy, /automatically emails a summary of the apartments discussed and next steps to your account email address/)
  assert.match(privacy, /Resend is the transactional email delivery provider/)
  const html = policyHtml('privacy')
  assert.match(html, /December 22, 2026/)
  assert.match(html, /Resend is the transactional email delivery provider/)
})
