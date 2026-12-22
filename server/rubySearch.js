import { ALLOWLISTED_LISTING_HOSTS } from './rubyConfig.js'
import { listApproved } from './listings.js'
import { sanitizeBoroughs, sanitizeNeighborhoods } from './rubyStore.js'

/** Fast non-reasoning model for live-call apartment search. Override with XAI_SEARCH_MODEL. */
export const FAST_SEARCH_MODEL = 'grok-4-1-fast-non-reasoning'
export const SEARCH_TIMEOUT_MS = 20_000
const MAX_RESULTS = 6
const XAI_RESPONSES_URL = 'https://api.x.ai/v1/responses'
export const LISTING_LIVENESS_TIMEOUT_MS = 2_000
const LISTING_PAGE_BYTES = 80_000

const UNAVAILABLE_LISTING_RE = /\b(?:off[-\s]?market|already rented|rented|leased|no longer available|listing removed|listing not found|unavailable)\b/i
const GONE_PAGE_RE = /no longer available|off[-\s]?market|already rented|listing removed|listing not found/i

export function searchModelName(override = '') {
  const named = String(override || '').trim()
  return named || FAST_SEARCH_MODEL
}

export const LISTING_SEARCH_SCHEMA = {
  type: 'object',
  properties: {
    listings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          address: { type: 'string' },
          neighborhood: { type: 'string' },
          borough: { type: 'string' },
          monthlyRent: { type: 'integer' },
          bedrooms: { type: 'string' },
          sourceSite: { type: 'string' },
          listingUrl: { type: 'string' },
          summary: { type: 'string' },
          contact: { type: 'string' },
        },
        required: ['title', 'address', 'neighborhood', 'borough', 'monthlyRent', 'bedrooms', 'sourceSite', 'listingUrl', 'summary', 'contact'],
        additionalProperties: false,
      },
    },
  },
  required: ['listings'],
  additionalProperties: false,
}

function bedroomsMatch(listingBeds, wanted) {
  const want = String(wanted || '').toLowerCase()
  if (!want) return true
  const raw = String(listingBeds ?? '').toLowerCase()
  if (!raw) return true
  if (want === 'studio') return raw === 'studio' || raw === '0' || /\bstudio\b/.test(raw)
  if (want === '3' || want === '4') {
    const n = Number((raw.match(/\b([0-9])\b/) || [])[1])
    if (Number.isFinite(n)) return n >= 3
    return raw === want || raw === `${want}br` || raw.startsWith(`${want} `) || /\b3\s*\+|3br\+|3\+/.test(raw)
  }
  return raw === want || raw === `${want}br` || raw.startsWith(`${want} `) || new RegExp(`\\b${want}\\s*(?:br|bed|bedroom)`).test(raw)
}

function parseRent(text) {
  const match = String(text || '').replace(/,/g, '').match(/\$?\s*(\d{3,5})(?:\s*\/\s*mo|\s*a month|\s*per month)?/i)
  return match ? Number(match[1]) : null
}

function parseBeds(text) {
  const value = String(text || '').toLowerCase()
  if (/\bstudio\b/.test(value)) return 'studio'
  const match = value.match(/\b([0-4])\s*(?:br|bed|bedroom)/)
  return match ? match[1] : ''
}

export function hostAllowed(urlString) {
  try {
    const host = new URL(urlString).hostname.toLowerCase()
    return ALLOWLISTED_LISTING_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))
  } catch {
    return false
  }
}

export function isListingUrl(value) {
  try {
    const url = new URL(String(value || '').trim())
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
    const host = url.hostname.toLowerCase()
    if (!host || host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1') return false
    if (!host.includes('.')) return false
    if (url.username || url.password) return false
    return true
  } catch {
    return false
  }
}

export function replyText(response) {
  if (typeof response?.output_text === 'string' && response.output_text.trim()) return response.output_text.trim()
  const parts = []
  for (const item of response?.output || []) {
    if (item.type !== 'message') continue
    for (const content of item.content || []) {
      if (content.type === 'output_text' && content.text) parts.push(content.text)
    }
  }
  return parts.join('\n').trim()
}

export function parseSearchPayload(text) {
  const raw = String(text || '').trim()
  if (!raw) return { listings: [] }
  const unfenced = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  const candidates = [unfenced]
  const start = unfenced.indexOf('{')
  const end = unfenced.lastIndexOf('}')
  if (start >= 0 && end > start) candidates.push(unfenced.slice(start, end + 1))
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate)
      if (Array.isArray(parsed)) return { listings: parsed }
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.listings)) return parsed
    } catch {
      /* try the next candidate */
    }
  }
  return { listings: [] }
}

function bedroomLabel(value) {
  const raw = String(value || '').trim().toLowerCase()
  if (raw === 'studio' || raw === '0') return 'studio'
  const match = raw.match(/\b([0-4])\b/)
  return match ? match[1] : raw.slice(0, 20)
}

function rentNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value)
  return parseRent(value)
}

export function normalizeLiveListing(row, index = 0) {
  if (!row || typeof row !== 'object') return null
  const url = String(row.listingUrl || row.url || '').trim()
  if (!isListingUrl(url)) return null
  const rent = rentNumber(row.monthlyRent ?? row.rent)
  const neighborhood = String(row.neighborhood || '').trim().slice(0, 80)
  const address = String(row.address || '').trim().slice(0, 160)
  const title = String(row.title || address || neighborhood || 'NYC apartment').trim().slice(0, 160)
  return {
    id: `live-${index}-${url}`.slice(0, 180),
    title,
    address,
    neighborhood,
    borough: String(row.borough || '').trim().slice(0, 40),
    rent: Number.isFinite(rent) ? rent : null,
    bedrooms: bedroomLabel(row.bedrooms),
    url,
    source: String(row.sourceSite || row.source || new URL(url).hostname.replace(/^www\./, '')).trim().slice(0, 80),
    summary: String(row.summary || '').trim().slice(0, 280),
    contact: String(row.contact || '').trim().slice(0, 160),
    live: true,
    label: 'Live web search result',
  }
}

export function filterLiveListings(rows, { dollarLimit, bedrooms } = {}) {
  const limit = Number(String(dollarLimit || '').replace(/[^\d]/g, ''))
  const seen = new Set()
  const results = []
  for (const [index, row] of (Array.isArray(rows) ? rows : []).entries()) {
    const listing = normalizeLiveListing(row, index)
    if (!listing) continue
    if (seen.has(listing.url)) continue
    if (listing.rent && limit && listing.rent > limit) continue
    if (listing.bedrooms && bedrooms && !bedroomsMatch(listing.bedrooms, bedrooms)) continue
    if (listingTextLooksUnavailable(listingHaystack(listing, row))) continue
    seen.add(listing.url)
    results.push(listing)
    if (results.length >= MAX_RESULTS) break
  }
  return results
}

export function listingHaystack(listing = {}, row = {}) {
  return [
    listing.title,
    listing.summary,
    listing.address,
    listing.neighborhood,
    row.title,
    row.summary,
    row.description,
    row.snippet,
  ].filter(Boolean).join(' ')
}

export function listingTextLooksUnavailable(text) {
  return UNAVAILABLE_LISTING_RE.test(String(text || ''))
}

export function listingPageLooksGone(html) {
  const raw = String(html || '')
  const title = (raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || ''
  return GONE_PAGE_RE.test(`${title} ${raw.slice(0, LISTING_PAGE_BYTES)}`)
}

function hostnameLooksPrivate(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '')
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return true
  if (host === '::1' || host === '0.0.0.0') return true
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (!ipv4) return false
  const [a, b] = ipv4.slice(1).map(Number)
  return a === 10 || a === 127 || a === 0 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254)
}

export function listingUrlIsCheckable(urlString) {
  if (!isListingUrl(urlString)) return false
  try {
    return !hostnameLooksPrivate(new URL(urlString).hostname)
  } catch {
    return false
  }
}

async function readListingPageText(response) {
  try {
    if (typeof response?.text === 'function') return String(await response.text() || '').slice(0, LISTING_PAGE_BYTES)
    if (typeof response?.json === 'function') return JSON.stringify(await response.json()).slice(0, LISTING_PAGE_BYTES)
  } catch {
    return ''
  }
  return ''
}

export async function checkListingLiveness(url, fetchImpl = fetch, timeoutMs = LISTING_LIVENESS_TIMEOUT_MS) {
  if (!listingUrlIsCheckable(url)) return { keep: true, reason: 'skip' }
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      redirect: 'follow',
      headers: { Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' },
      signal: AbortSignal.timeout(timeoutMs),
    })
    const status = Number(response?.status) || 0
    if (status === 404 || status === 410) return { keep: false, reason: 'gone', status }
    if (status === 403 || status === 429 || status >= 500 || status < 200) return { keep: true, reason: 'pass-through', status }
    if (status >= 400) return { keep: true, reason: 'pass-through', status }
    const html = await readListingPageText(response)
    if (listingPageLooksGone(html)) return { keep: false, reason: 'unavailable-page', status }
    return { keep: true, reason: 'ok', status }
  } catch {
    return { keep: true, reason: 'timeout-or-network' }
  }
}

export async function filterActiveListings(listings, fetchImpl = fetch) {
  const rows = Array.isArray(listings) ? listings : []
  const checks = await Promise.all(rows.map(async (listing) => {
    if (!listing?.url) return listing
    const live = await checkListingLiveness(listing.url, fetchImpl)
    return live.keep ? listing : null
  }))
  return checks.filter(Boolean)
}

function placeLine({ boroughs, neighborhoods }) {
  const places = [...sanitizeBoroughs(boroughs), sanitizeNeighborhoods(neighborhoods)].filter(Boolean)
  return places.length ? places.join(', ') : 'anywhere in New York City'
}

function bedroomSearchLabel(bedrooms) {
  const beds = String(bedrooms || '').toLowerCase()
  if (beds === 'studio') return 'studio'
  if (beds === '3' || beds === '4') return '3 or more bedrooms'
  return `${beds} bedroom`
}

export function buildApartmentSearchRequest({ dollarLimit, bedrooms, boroughs = [], neighborhoods = '', model = '' }) {
  const limit = Number(String(dollarLimit || '').replace(/[^\d]/g, ''))
  const place = placeLine({ boroughs, neighborhoods })
  const beds = bedroomSearchLabel(bedrooms)
  return {
    model: searchModelName(model),
    store: false,
    max_output_tokens: 1800,
    tools: [{
      type: 'web_search',
      user_location: {
        type: 'approximate',
        country: 'US',
        city: 'New York',
        region: 'New York',
        timezone: 'America/New_York',
      },
    }],
    text: {
      format: {
        type: 'json_schema',
        name: 'nyc_apartment_listings',
        strict: true,
        schema: LISTING_SEARCH_SCHEMA,
      },
    },
    input: [
      {
        role: 'system',
        content: [
          'You are Ruby, an AI apartment hunter for LeasePath. You are not a person or a broker.',
          'Use one quick web search. Return 4 to 6 real New York City rental listings a renter can open now.',
          'Strongly prioritize currently active, recently posted listings. Prefer units posted in the last few days that are still taking inquiries.',
          'Exclude off-market, rented, leased, unavailable, expired, or removed listings. Skip any result whose title or snippet says the apartment is gone.',
          'Each listing needs a direct http or https URL. Skip search-results pages. Never invent a listing, rent, address, or URL.',
          'Never mention housing voucher programs. Search only by monthly rent, bedrooms, and NYC neighborhoods or boroughs.',
          'Do not promise a unit, a rent, or a lease. Keep summaries to one short sentence.',
          'If a public listing shows a broker, landlord, phone, or email, copy that contact. Otherwise leave contact empty.',
        ].join(' '),
      },
      {
        role: 'user',
        content: `Find 4 to 6 currently active, recently posted NYC apartments for rent at or under $${limit} a month. Bedrooms: ${beds}. Area: ${place}. Exclude off-market, rented, leased, unavailable, or removed listings. Return title, address or neighborhood, monthly rent, bedrooms, source site, direct listing URL, a one-sentence summary, and any public contact.`,
      },
    ],
  }
}

function publicSearchError(status) {
  if (status === 401 || status === 403) {
    return { ok: false, error: 'search_unavailable', message: 'Ruby cannot search live listings right now. Try again later.' }
  }
  if (status === 429) {
    return { ok: false, error: 'rate_limited', message: 'Ruby is searching a lot right now. Wait a minute and try again.' }
  }
  return { ok: false, error: 'search_failed', message: 'Ruby could not finish that apartment search. Try again in a moment.' }
}

async function searchLiveApartments({ apiKey, dollarLimit, bedrooms, boroughs, neighborhoods, fetchImpl, model }) {
  if (!String(apiKey || '').trim()) {
    return {
      ok: false,
      error: 'missing_key',
      message: 'Ruby cannot search live listings right now. Try again later.',
    }
  }

  let response
  try {
    response = await fetchImpl(XAI_RESPONSES_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildApartmentSearchRequest({ dollarLimit, bedrooms, boroughs, neighborhoods, model })),
      signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
    })
  } catch {
    return { ok: false, error: 'search_failed', message: 'Ruby could not finish that apartment search. Try again in a moment.' }
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) return publicSearchError(response.status)

  const parsed = parseSearchPayload(replyText(data))
  const candidates = filterLiveListings(parsed.listings, { dollarLimit, bedrooms })
  const results = await filterActiveListings(candidates, fetchImpl)
  return {
    ok: true,
    live: true,
    scraped: false,
    dollarLimit: Number(String(dollarLimit || '').replace(/[^\d]/g, '')),
    bedrooms: String(bedrooms || ''),
    boroughs: sanitizeBoroughs(boroughs),
    neighborhoods: sanitizeNeighborhoods(neighborhoods),
    results,
    listings: results,
    message: results.length
      ? `Found ${results.length} live NYC listing${results.length === 1 ? '' : 's'}. Open each link to confirm the apartment is still available.`
      : 'Ruby did not find current listings that fit that budget, bedroom size, and area. Try a nearby neighborhood or search again in a little while.',
  }
}

function withListings(payload, rows) {
  const listings = Array.isArray(rows) ? rows : []
  return { ...payload, results: listings, listings }
}

async function leasepathListings({ listingsKv, dollarLimit, bedrooms }) {
  const results = []
  if (!listingsKv) return results
  const limit = Number(String(dollarLimit || '').replace(/[^\d]/g, ''))
  const beds = String(bedrooms || '').trim().toLowerCase()
  try {
    const rows = await listApproved(listingsKv)
    for (const row of rows) {
      const rent = Number(row.rent)
      if (!Number.isFinite(rent) || rent > limit) continue
      if (!bedroomsMatch(row.bedrooms ?? row.beds, beds)) continue
      results.push({
        id: row.id,
        title: row.title || row.neighborhood || 'LeasePath listing',
        rent,
        bedrooms: String(row.bedrooms ?? row.beds ?? ''),
        neighborhood: row.neighborhood || '',
        borough: row.borough || '',
        url: row.id ? `https://leasepath.app/#/listing/${row.id}` : '',
        source: 'leasepath',
        live: false,
        label: 'LeasePath listing',
      })
    }
  } catch {
    /* listing store unavailable */
  }
  return results
}

export async function searchApartments({
  listingsKv,
  dollarLimit,
  bedrooms,
  boroughs = [],
  neighborhoods = '',
  pastedUrl = '',
  pastedText = '',
  apiKey = '',
  fetchImpl = fetch,
  live = true,
  model = '',
}) {
  const limit = Number(String(dollarLimit || '').replace(/[^\d]/g, ''))
  const beds = String(bedrooms || '').trim().toLowerCase()
  if (!limit || !beds) {
    return { ok: false, error: 'need_prefs', message: 'Save a dollar limit and bedroom size first.' }
  }

  const results = await leasepathListings({ listingsKv, dollarLimit: limit, bedrooms: beds })

  if (pastedUrl) {
    if (!hostAllowed(pastedUrl)) {
      return withListings({
        ok: true,
        scraped: false,
        pasted: {
          accepted: false,
          message: 'LeasePath does not scrape listing sites. Paste the rent and bedroom size, or open the listing yourself and confirm the details.',
        },
      }, results)
    }
    results.push({
      id: 'pasted-url',
      title: 'Allowlisted listing you pasted',
      rent: parseRent(pastedText) || null,
      bedrooms: parseBeds(pastedText) || beds,
      url: pastedUrl,
      source: 'allowlisted',
    })
  }

  if (pastedText) {
    const rent = parseRent(pastedText)
    const pastedBeds = parseBeds(pastedText) || beds
    if (rent && rent <= limit && bedroomsMatch(pastedBeds, beds)) {
      results.push({
        id: 'pasted-text',
        title: 'Listing you pasted',
        rent,
        bedrooms: pastedBeds,
        source: 'pasted',
      })
    } else if (rent && rent > limit) {
      return withListings({
        ok: true,
        scraped: false,
        pasted: { accepted: false, message: `That pasted rent is over your ${limit} dollar limit.` },
      }, results)
    }
  }

  if (!live && (pastedUrl || pastedText)) {
    return withListings({
      ok: true,
      scraped: false,
      dollarLimit: limit,
      bedrooms: beds,
      message: results.length ? `Found ${results.length} that fit the dollar limit and bedroom size.` : 'No LeasePath listings fit that dollar limit and bedroom size yet. Paste a listing if you have one.',
    }, results.slice(0, 12))
  }

  const liveResult = await searchLiveApartments({
    apiKey,
    dollarLimit: limit,
    bedrooms: beds,
    boroughs,
    neighborhoods,
    fetchImpl,
    model,
  })
  if (!liveResult.ok) {
    const fallback = results.slice(0, 12)
    return withListings({
      ...liveResult,
      message: fallback.length
        ? `${liveResult.message} LeasePath listings that fit are shown while you retry.`
        : liveResult.message,
    }, fallback)
  }

  const merged = [...liveResult.results]
  for (const row of results) {
    if (merged.length >= 12) break
    if (row.url && merged.some((item) => item.url === row.url)) continue
    merged.push(row)
  }

  return withListings({
    ...liveResult,
    message: liveResult.results.length
      ? liveResult.message
      : (merged.length
        ? `Found ${merged.length} that fit the dollar limit and bedroom size.`
        : liveResult.message),
  }, merged)
}
