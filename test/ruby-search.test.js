import assert from 'node:assert/strict'
import test from 'node:test'
import { handleRubyApi } from '../server/rubyApi.js'
import { draftInquiry } from '../server/rubyInquiry.js'
import {
  FAST_SEARCH_MODEL,
  SEARCH_TIMEOUT_MS,
  LISTING_LIVENESS_TIMEOUT_MS,
  buildApartmentSearchRequest,
  checkListingLiveness,
  filterActiveListings,
  filterLiveListings,
  isListingUrl,
  listingPageLooksGone,
  listingTextLooksUnavailable,
  parseSearchPayload,
  replyText,
  searchApartments,
} from '../server/rubySearch.js'
import { createMemoryRubyStore, prefsContainProgram, sanitizeNeighborhoods, sanitizePrefs } from '../server/rubyStore.js'
import { listingEmail, serverSearchPayload } from '../src/rubyIntake.js'

const origin = 'http://localhost:5183'

function cookieJar(result) {
  return (result.cookies || []).map((cookie) => cookie.split(';')[0]).join('; ')
}

test('live search uses the fast non-reasoning model, a 20s timeout, and an env override', () => {
  assert.equal(FAST_SEARCH_MODEL, 'grok-4-1-fast-non-reasoning')
  assert.equal(SEARCH_TIMEOUT_MS, 20_000)
  const request = buildApartmentSearchRequest({ dollarLimit: '2500', bedrooms: '2', model: 'grok-custom-fast' })
  assert.equal(request.model, 'grok-custom-fast')
  const prompt = JSON.stringify(request)
  assert.match(prompt, /4 to 6/)
  assert.match(prompt, /currently active, recently posted/)
  assert.match(prompt, /off-market, rented, leased, unavailable/)
  assert.doesNotMatch(prompt, /guaranteed|eligible|qualify|\bapproved\b/i)
})

test('listing URLs must be real http(s) links', () => {
  assert.equal(isListingUrl('https://streeteasy.com/building/example/1a'), true)
  assert.equal(isListingUrl('http://www.apartments.com/nyc/unit-12'), true)
  assert.equal(isListingUrl('javascript:alert(1)'), false)
  assert.equal(isListingUrl('not a url'), false)
  assert.equal(isListingUrl('https://localhost/listing'), false)
  assert.equal(isListingUrl('ftp://example.com/listing'), false)
  assert.equal(isListingUrl(''), false)
})

test('xAI search request uses web_search, NYC location, and no voucher fields', () => {
  const request = buildApartmentSearchRequest({
    dollarLimit: '3200',
    bedrooms: '1',
    boroughs: ['Brooklyn'],
    neighborhoods: 'Park Slope',
  })
  assert.equal(request.model, 'grok-4-1-fast-non-reasoning')
  assert.equal(request.max_output_tokens, 1800)
  assert.equal(request.store, false)
  assert.deepEqual(request.tools, [{
    type: 'web_search',
    user_location: {
      type: 'approximate',
      country: 'US',
      city: 'New York',
      region: 'New York',
      timezone: 'America/New_York',
    },
  }])
  assert.equal(request.text.format.type, 'json_schema')
  assert.equal(request.text.format.strict, true)
  const blob = JSON.stringify(request)
  assert.match(blob, /\$3200/)
  assert.match(blob, /Park Slope/)
  assert.match(blob, /Brooklyn/)
  assert.doesNotMatch(blob, /HASA|CityFHEPS|Section 8|voucherProgram|hasVoucher/)
})

test('search response parsing keeps structured listings and drops broken URLs', () => {
  const parsed = parseSearchPayload(`Here are the listings:\n\`\`\`json\n${JSON.stringify({
    listings: [
      {
        title: 'Sunny 1BR in Park Slope',
        address: '123 Example Ave',
        neighborhood: 'Park Slope',
        borough: 'Brooklyn',
        monthlyRent: 3100,
        bedrooms: '1',
        sourceSite: 'StreetEasy',
        listingUrl: 'https://streeteasy.com/rental/123',
        summary: 'One bedroom near the park.',
        contact: 'leasing@example.com',
      },
      {
        title: 'Broken link apartment',
        listingUrl: 'not-a-url',
        monthlyRent: 2000,
        bedrooms: '1',
      },
    ],
  })}\n\`\`\``)
  const results = filterLiveListings(parsed.listings, { dollarLimit: 3200, bedrooms: '1' })
  assert.equal(results.length, 1)
  assert.equal(results[0].url, 'https://streeteasy.com/rental/123')
  assert.equal(results[0].live, true)
  assert.equal(results[0].label, 'Live web search result')
  assert.equal(results[0].rent, 3100)
  assert.equal(filterLiveListings(parsed.listings, { dollarLimit: 2500, bedrooms: '1' }).length, 0)
})

test('replyText reads Responses API output_text or message content', () => {
  assert.equal(replyText({ output_text: '{"listings":[]}' }), '{"listings":[]}')
  assert.equal(replyText({
    output: [{ type: 'web_search_call' }, { type: 'message', content: [{ type: 'output_text', text: '{"listings":[]}' }] }],
  }), '{"listings":[]}')
})

test('live search posts to xAI and never forwards a voucher program', async () => {
  let captured = null
  const result = await searchApartments({
    dollarLimit: '2800',
    bedrooms: 'studio',
    boroughs: ['Queens'],
    neighborhoods: 'Astoria',
    apiKey: 'xai-test-key',
    fetchImpl: async (url, options) => {
      if (String(url).includes('api.x.ai')) {
        captured = { url, options, body: JSON.parse(options.body) }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            output_text: JSON.stringify({
              listings: [{
                title: 'Astoria studio',
                address: '30-10 Example St',
                neighborhood: 'Astoria',
                borough: 'Queens',
                monthlyRent: 2400,
                bedrooms: 'studio',
                sourceSite: 'StreetEasy',
                listingUrl: 'https://streeteasy.com/rental/studio-1',
                summary: 'Studio near the train.',
                contact: '',
              }],
            }),
          }),
        }
      }
      return { ok: false, status: 403, text: async () => 'blocked' }
    },
  })
  assert.equal(captured.url, 'https://api.x.ai/v1/responses')
  assert.equal(captured.options.headers.Authorization, 'Bearer xai-test-key')
  assert.equal(captured.body.tools[0].type, 'web_search')
  assert.equal(JSON.stringify(captured.body).includes('xai-test-key'), false)
  assert.doesNotMatch(JSON.stringify(captured.body), /HASA|CityFHEPS|Section 8/)
  assert.equal(result.ok, true)
  assert.equal(result.live, true)
  assert.equal(result.results[0].url, 'https://streeteasy.com/rental/studio-1')
  assert.match(result.message, /live NYC listing/)
})

test('missing key, rate limits, and empty results stay in plain English', async () => {
  const missing = await searchApartments({ dollarLimit: '2000', bedrooms: '1', apiKey: '' })
  assert.equal(missing.ok, false)
  assert.equal(missing.error, 'missing_key')
  assert.match(missing.message, /cannot search live listings right now/)
  assert.doesNotMatch(missing.message, /XAI_API_KEY|wrangler|stack/i)

  const limited = await searchApartments({
    dollarLimit: '2000',
    bedrooms: '1',
    apiKey: 'xai-test-key',
    fetchImpl: async () => ({ ok: false, status: 429, json: async () => ({}) }),
  })
  assert.equal(limited.error, 'rate_limited')
  assert.match(limited.message, /Wait a minute/)

  const empty = await searchApartments({
    dollarLimit: '2000',
    bedrooms: '1',
    apiKey: 'xai-test-key',
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({ output_text: '{"listings":[]}' }),
    }),
  })
  assert.equal(empty.ok, true)
  assert.equal(empty.results.length, 0)
  assert.match(empty.message, /did not find current listings/)
})

test('browser search payload and server prefs never carry voucher answers', async () => {
  const payload = serverSearchPayload({
    dollarLimit: '3000',
    bedrooms: '2',
    local: {
      boroughs: ['Queens', 'Narnia'],
      neighborhoods: 'Astoria',
      hasVoucher: true,
      voucherProgram: 'CityFHEPS',
    },
  })
  assert.deepEqual(payload, {
    dollarLimit: '3000',
    monthlyBudget: '3000',
    bedrooms: '2',
    boroughs: ['Queens'],
    neighborhoods: 'Astoria',
  })
  assert.equal(prefsContainProgram(payload), false)
  assert.equal(prefsContainProgram({ voucherProgram: 'HASA' }), true)
  assert.equal(sanitizeNeighborhoods('Astoria CityFHEPS voucher'), 'Astoria')
  assert.deepEqual(sanitizePrefs({
    dollarLimit: '3000',
    bedrooms: '2',
    boroughs: ['Queens'],
    neighborhoods: 'Astoria HASA',
    voucherProgram: 'HASA',
  }), {
    dollarLimit: '3000',
    bedrooms: '2',
    boroughs: ['Queens'],
    neighborhoods: 'Astoria',
  })

  const store = createMemoryRubyStore()
  const refused = await handleRubyApi({
    method: 'POST',
    pathname: '/api/ruby/search',
    body: { ...payload, voucherProgram: 'CityFHEPS' },
    origin,
    requestOrigin: origin,
    secret: 'test-secret',
    store,
    ip: 'preview',
    env: { XAI_API_KEY: 'xai-test-key' },
    fetchImpl: async () => {
      throw new Error('search should not run when a voucher field is present')
    },
  })
  assert.equal(refused.status, 400)
  assert.equal(refused.json.error, 'program')

  const cookie = cookieJar(refused)
  const searched = await handleRubyApi({
    method: 'POST',
    pathname: '/api/ruby/search',
    body: payload,
    cookieHeader: cookie,
    origin,
    requestOrigin: origin,
    secret: 'test-secret',
    store,
    ip: 'preview',
    env: { XAI_API_KEY: 'xai-test-key' },
    fetchImpl: async (url, options) => {
      if (!String(url).includes('api.x.ai')) return { ok: false, status: 403, text: async () => '' }
      const body = JSON.parse(options.body)
      assert.doesNotMatch(JSON.stringify(body), /CityFHEPS|HASA|voucherProgram|hasVoucher/)
      return {
        ok: true,
        status: 200,
        json: async () => ({ output_text: '{"listings":[]}' }),
      }
    },
  })
  assert.equal(searched.status, 200)
  const status = await handleRubyApi({
    method: 'GET',
    pathname: '/api/ruby/status',
    cookieHeader: cookieJar(searched) || cookie,
    origin,
    requestOrigin: origin,
    secret: 'test-secret',
    store,
    ip: 'preview',
  })
  assert.equal(status.json.dollarLimit, '3000')
  assert.equal(status.json.bedrooms, '2')
  assert.deepEqual(status.json.boroughs, ['Queens'])
  assert.equal(status.json.neighborhoods, 'Astoria')
  assert.equal(JSON.stringify(status.json).includes('CityFHEPS'), false)
})

test('saved search prefs keep neighborhoods and still omit voucher names', async () => {
  const store = createMemoryRubyStore()
  const first = await handleRubyApi({
    method: 'GET',
    pathname: '/api/ruby/status',
    origin,
    requestOrigin: origin,
    secret: 'test-secret',
    store,
    ip: 'preview',
  })
  const cookie = cookieJar(first)
  const saved = await handleRubyApi({
    method: 'POST',
    pathname: '/api/ruby/prefs',
    body: {
      dollarLimit: '2700',
      bedrooms: '1',
      boroughs: ['Bronx'],
      neighborhoods: 'Mott Haven',
    },
    cookieHeader: cookie,
    origin,
    requestOrigin: origin,
    secret: 'test-secret',
    store,
    ip: 'preview',
  })
  assert.equal(saved.status, 200)
  assert.deepEqual(saved.json.boroughs, ['Bronx'])
  assert.equal(saved.json.neighborhoods, 'Mott Haven')
  const status = await handleRubyApi({
    method: 'GET',
    pathname: '/api/ruby/status',
    cookieHeader: cookieJar(saved) || cookie,
    origin,
    requestOrigin: origin,
    secret: 'test-secret',
    store,
    ip: 'preview',
  })
  assert.equal(status.json.neighborhoods, 'Mott Haven')
  assert.equal(JSON.stringify(status.json).includes('HASA'), false)
})

test('landlord drafts can mention a voucher only after an explicit client opt-in, without a program name', () => {
  const plain = draftInquiry({ listingTitle: 'Astoria studio', listingUrl: 'https://streeteasy.com/rental/studio-1' })
  assert.doesNotMatch(plain, /voucher|HASA|CityFHEPS|Section 8/i)
  const opted = draftInquiry({
    listingTitle: 'Astoria studio',
    mentionVoucher: true,
  })
  assert.match(opted, /housing voucher/)
  assert.doesNotMatch(opted, /HASA|CityFHEPS|Section 8/)
  assert.equal(listingEmail('Call 212-555-0100 or write leasing@example.com'), 'leasing@example.com')
})

test('a slow live search fails fast and still returns LeasePath listings', async () => {
  const listingsKv = {
    async get(key, type) {
      if (key === 'index:approved') return type === 'json' ? ['unit-1'] : '["unit-1"]'
      if (key === 'approved:unit-1') {
        const row = {
          id: 'unit-1',
          status: 'approved',
          rent: 2400,
          bedrooms: 1,
          neighborhood: 'Astoria',
          borough: 'Queens',
          address: '30-10 Example St',
        }
        return type === 'json' ? row : JSON.stringify(row)
      }
      return null
    },
  }
  let signal = null
  const started = Date.now()
  const result = await searchApartments({
    listingsKv,
    dollarLimit: '2800',
    bedrooms: '1',
    apiKey: 'xai-test-key',
    model: 'grok-4-1-fast-non-reasoning',
    fetchImpl: async (_url, options) => {
      signal = options.signal
      const error = new Error('The operation was aborted due to timeout')
      error.name = 'TimeoutError'
      throw error
    },
  })
  assert.ok(Date.now() - started < 1000)
  assert.ok(signal)
  assert.equal(typeof signal.aborted, 'boolean')
  assert.equal(result.ok, false)
  assert.equal(result.error, 'search_failed')
  assert.match(result.message, /Try again in a moment/)
  assert.match(result.message, /LeasePath listings that fit/)
  assert.equal(result.listings.length, 1)
  assert.equal(result.results.length, 1)
  assert.equal(result.listings[0].neighborhood, 'Astoria')
  assert.equal(result.listings[0].source, 'leasepath')
})

test('active-listing filter drops rented snippets and keeps blocked listing pages', async () => {
  assert.equal(LISTING_LIVENESS_TIMEOUT_MS, 2_000)
  assert.equal(listingTextLooksUnavailable('Sunny 1BR — already rented'), true)
  assert.equal(listingTextLooksUnavailable('This listing is no longer available'), true)
  assert.equal(listingTextLooksUnavailable('Off-market studio in Astoria'), true)
  assert.equal(listingTextLooksUnavailable('Sunny 1BR in Park Slope'), false)
  assert.equal(listingPageLooksGone('<title>Listing not found</title><p>Sorry</p>'), true)
  assert.equal(listingPageLooksGone('<title>1BR for rent</title><p>Available now</p>'), false)

  const mixed = filterLiveListings([
    {
      title: 'Park Slope 1BR — rented',
      neighborhood: 'Park Slope',
      borough: 'Brooklyn',
      monthlyRent: 3000,
      bedrooms: '1',
      listingUrl: 'https://streeteasy.com/rental/gone-1',
      summary: 'Was a nice unit.',
    },
    {
      title: 'Park Slope 1BR still listed',
      neighborhood: 'Park Slope',
      borough: 'Brooklyn',
      monthlyRent: 3000,
      bedrooms: '1',
      listingUrl: 'https://streeteasy.com/rental/live-1',
      summary: 'One bedroom near the park.',
      snippet: 'Available now',
    },
  ], { dollarLimit: 3200, bedrooms: '1' })
  assert.equal(mixed.length, 1)
  assert.equal(mixed[0].url, 'https://streeteasy.com/rental/live-1')

  const gone = await checkListingLiveness('https://streeteasy.com/rental/missing', async () => ({
    ok: false,
    status: 404,
    text: async () => 'Not Found',
  }))
  assert.equal(gone.keep, false)

  const blocked = await checkListingLiveness('https://streeteasy.com/rental/live-1', async () => ({
    ok: false,
    status: 403,
    text: async () => 'Forbidden',
  }))
  assert.equal(blocked.keep, true)

  const timedOut = await checkListingLiveness('https://www.zillow.com/homedetails/1', async () => {
    const error = new Error('The operation was aborted due to timeout')
    error.name = 'TimeoutError'
    throw error
  })
  assert.equal(timedOut.keep, true)

  const kept = await filterActiveListings([
    { url: 'https://streeteasy.com/rental/missing', title: 'Missing' },
    { url: 'https://www.apartments.com/nyc/unit-12', title: 'Blocked but live' },
    { url: 'https://www.zillow.com/homedetails/1', title: 'Timeout keep' },
  ], async (url) => {
    if (String(url).includes('missing')) return { ok: false, status: 404, text: async () => 'gone' }
    if (String(url).includes('apartments.com')) return { ok: false, status: 403, text: async () => 'nope' }
    const error = new Error('timeout')
    error.name = 'TimeoutError'
    throw error
  })
  assert.deepEqual(kept.map((row) => row.title), ['Blocked but live', 'Timeout keep'])
})

test('live search drops a 404 listing and keeps a 403 StreetEasy page', async () => {
  const result = await searchApartments({
    dollarLimit: '3200',
    bedrooms: '1',
    apiKey: 'xai-test-key',
    fetchImpl: async (url) => {
      if (String(url).includes('api.x.ai')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            output_text: JSON.stringify({
              listings: [
                {
                  title: 'Gone unit',
                  neighborhood: 'Park Slope',
                  borough: 'Brooklyn',
                  monthlyRent: 3000,
                  bedrooms: '1',
                  sourceSite: 'StreetEasy',
                  listingUrl: 'https://streeteasy.com/rental/gone-404',
                  summary: 'A one bedroom.',
                  contact: '',
                  address: '1 Example Ave',
                },
                {
                  title: 'Live Park Slope 1BR',
                  neighborhood: 'Park Slope',
                  borough: 'Brooklyn',
                  monthlyRent: 3100,
                  bedrooms: '1',
                  sourceSite: 'StreetEasy',
                  listingUrl: 'https://streeteasy.com/rental/live-403',
                  summary: 'A one bedroom near the park.',
                  contact: '',
                  address: '2 Example Ave',
                },
              ],
            }),
          }),
        }
      }
      if (String(url).includes('gone-404')) return { ok: false, status: 404, text: async () => 'Not Found' }
      return { ok: false, status: 403, text: async () => 'Forbidden' }
    },
  })
  assert.equal(result.ok, true)
  assert.equal(result.results.length, 1)
  assert.equal(result.results[0].url, 'https://streeteasy.com/rental/live-403')
})
