import { handleApi } from '../server/api.js'
import { handleRubyApi, isRubyPath } from '../server/rubyApi.js'
import { createMemoryRubyStore } from '../server/rubyStore.js'
import { durableRubyStore, RubyBook } from './rubyBook.js'

const fallbackRubyStore = createMemoryRubyStore()
import { policyHtml, policySlug } from '../server/policyPages.js'
import { searchHtmlForPath, parseSearchPath } from '../server/searchPages.js'
import { AccountBook, durableAccounts } from './accountBook.js'
import { UsageMeter, durableUsage } from './usageMeter.js'
import { SECURITY_HEADERS } from './security.js'
import { guardChat } from './chatGuard.js'
import { handleWaitlist } from '../server/waitlist.js'
import { checkRateLimitKey, networkKey } from './chatGuard.js'
import { guardListingSubmit } from './listingsGuard.js'
import { comingSoonHtml, isApiPath, isAssetPath, PAUSED_ROBOTS, PAUSED_SITEMAP, sitePaused } from './pause.js'
import { MAX_PHOTOS_TOTAL_BYTES } from '../src/data/listingForm.js'
import { LEASEBOT_ONLY, leasebotSitemapXml } from '../src/features.js'
import { isSpaPath, robotsTxt, sitemapXml } from '../src/seo.js'
import { injectSeo } from '../server/seoHtml.js'

export { UsageMeter, AccountBook, RubyBook }

function requestOrigin(url) {
  return new URL(url).origin
}

// Photo data URLs travel inside the listing JSON as base64, so listing writes get their own cap:
// the shared 2 MB decoded photo budget is ~2.7 MB once base64-encoded, plus room for the text fields.
const CHAT_MAX_BODY = 100_000
const MAX_BODY = Math.ceil((MAX_PHOTOS_TOTAL_BYTES * 4) / 3) + 200_000

// Landlord writes: a new submission, an edit, a takedown, and the private token lookup.
const LISTING_WRITE_PATHS = [
  /^\/api\/listings$/,
  /^\/api\/listings\/edit$/,
  /^\/api\/listings\/edit\/save$/,
  /^\/api\/listings\/edit\/remove$/,
]

// Static files get the same headers from public/_headers (generated from worker/security.js).
// The Worker answers /api and the policy pages itself.
export { SECURITY_HEADERS }

function withSecurity(response) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value)
  return response
}

function jsonResponse(result) {
  // A route may answer with its own Response (a photo). Security headers still get applied.
  if (result.raw) {
    for (const cookie of result.cookies || []) result.raw.headers.append('Set-Cookie', cookie)
    return withSecurity(result.raw)
  }
  const headers = new Headers({ 'content-type': 'application/json', 'cache-control': result.cacheControl || 'no-store' })
  for (const cookie of result.cookies || []) headers.append('Set-Cookie', cookie)
  if (result.status === 204) return withSecurity(new Response(null, { status: 204, headers }))
  return withSecurity(new Response(JSON.stringify(result.json), { status: result.status, headers }))
}

function badRequest(status) {
  return jsonResponse({
    status,
    json: { error: 'bad_request', message: 'That question could not be sent. Shorten it and try again.' },
    cookies: [],
  })
}

// Clean shareable paths for hash-routed app pages. Each one 301s to the app route.
const SHARE_PAGES = ['after-you-find', 'steps', 'resources', 'plan', 'blog', 'list-unit', 'listings-admin', 'edit-listing', 'voucher-ready', 'sponsor', 'listing-check', 'docs-tracker', 'guides', 'partners', 'rent-share', 'rent-calculator', 'roadmap', 'shelter-roadmap', 'after-movein', 'tenant-rights', 'utility-help', 'heap', 'viewing-checklist', 'viewing', 'waitlist', 'waitlist-tracker', 'youth', 'youth-lgbtq', 'install', 'share', 'install-and-share', 'caseworker-pack', 'inspection-prep', 'scam-alerts', 'moving-help', 'know-your-rights', 'landlord-welcome', 'match-alerts', 'income-check', 'income-prescreen', 'borough-guides', 'leasebot', 'pricing', 'ruby', 'ruby-hub', 'approve', 'tools', 'handbook']
export const SHARE_PATHS = Object.fromEntries(
  SHARE_PAGES.flatMap((page) => [[`/${page}`, `/#/${page}`], [`/${page}/`, `/#/${page}`]]),
)

async function route(request, env) {
  const url = new URL(request.url)

  // The storefront switch (worker/pause.js). While paused, every page answers with the
  // placeholder and the API refuses cleanly; only real files keep serving.
  if (sitePaused(env) && (isApiPath(url.pathname) || !isAssetPath(url.pathname))) {
    // A closed robots.txt and an empty sitemap, so a placeholder never gets indexed
    // and search results stop sending people to pages that are dark.
    if (url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml') {
      const isRobots = url.pathname === '/robots.txt'
      return withSecurity(new Response(isRobots ? PAUSED_ROBOTS : PAUSED_SITEMAP, {
        status: 200,
        headers: {
          'content-type': isRobots ? 'text/plain; charset=utf-8' : 'application/xml; charset=utf-8',
          'cache-control': 'no-store',
        },
      }))
    }
    if (isApiPath(url.pathname)) {
      return withSecurity(new Response(JSON.stringify({
        error: 'paused',
        message: 'LeasePath is paused for a few days. HASA, CityFHEPS and Section 8 resources are at https://nyc.gov/hra.',
      }), {
        status: 503,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
      }))
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return withSecurity(new Response(null, { status: 503, headers: { allow: 'GET, HEAD', 'cache-control': 'no-store' } }))
    }
    return withSecurity(new Response(request.method === 'HEAD' ? null : comingSoonHtml(), {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
      },
    }))
  }

  if (url.pathname === '/robots.txt') {
    return withSecurity(new Response(request.method === 'HEAD' ? null : robotsTxt(), {
      status: 200,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300' },
    }))
  }
  if (url.pathname === '/sitemap.xml') {
    const xml = LEASEBOT_ONLY ? leasebotSitemapXml() : sitemapXml()
    return withSecurity(new Response(request.method === 'HEAD' ? null : xml, {
      status: 200,
      headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=300' },
    }))
  }
  const slug = policySlug(url.pathname)
  if (slug) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return withSecurity(new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } }))
    }
    return withSecurity(new Response(request.method === 'HEAD' ? null : policyHtml(slug), {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=300',
      },
    }))
  }
  const search = parseSearchPath(url.pathname)
  if (search) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return withSecurity(new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } }))
    }
    return withSecurity(new Response(request.method === 'HEAD' ? null : searchHtmlForPath(url.pathname), {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=300',
      },
    }))
  }
  if (!url.pathname.startsWith('/api/')) {
    if (isAssetPath(url.pathname) && env.ASSETS) {
      return env.ASSETS.fetch(request)
    }
    if (isSpaPath(url.pathname) && env.ASSETS) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return withSecurity(new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } }))
      }
      const shell = await env.ASSETS.fetch(new Request(new URL('/', request.url), request))
      const html = injectSeo(await shell.text(), url.pathname.replace(/\/+$/, '') || '/')
      return withSecurity(new Response(request.method === 'HEAD' ? null : html, {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'public, max-age=60',
        },
      }))
    }
    if (url.pathname === '/' && env.ASSETS) {
      return env.ASSETS.fetch(request)
    }
    return jsonResponse({ status: 404, json: { error: 'not_found' }, cookies: [] })
  }

  let body = {}
  let rawBody = ''
  if (request.method === 'POST' || request.method === 'PUT') {
    // Content-Length can be missing or wrong, so the size is checked on what was actually read.
    const limit = url.pathname.startsWith('/api/listings') ? MAX_BODY : CHAT_MAX_BODY
    if (Number(request.headers.get('content-length') || 0) > limit) return badRequest(413)
    let text
    try {
      text = await request.text()
    } catch {
      return badRequest(400)
    }
    if (text.length > limit) return badRequest(413)
    rawBody = text
    if (text && url.pathname !== '/api/billing/webhook' && !url.pathname.startsWith('/api/ruby/twilio/')) {
      try {
        body = JSON.parse(text)
      } catch {
        return badRequest(400)
      }
    }
  }

  if (isRubyPath(url.pathname)) {
    const rubyStore = env.RUBY_BOOK ? durableRubyStore(env.RUBY_BOOK) : fallbackRubyStore
    const rateLimit = (url.pathname === '/api/ruby/session-token' || url.pathname === '/api/ruby/search') && request.method === 'POST'
      ? () => checkRateLimitKey(env.RUBY_LIMITER, `ruby:${networkKey(request.headers.get('cf-connecting-ip') || '')}`)
      : null
    return jsonResponse(await handleRubyApi({
      method: request.method,
      pathname: url.pathname,
      body,
      rawBody,
      cookieHeader: request.headers.get('cookie') || '',
      origin: request.headers.get('origin') || '',
      requestOrigin: requestOrigin(request.url),
      ip: request.headers.get('cf-connecting-ip') || '',
      secret: env.LEASEPATH_AUTH_SECRET || '',
      googleClientId: env.GOOGLE_CLIENT_ID || '',
      usage: env.USAGE_METER ? durableUsage(env.USAGE_METER) : null,
      accounts: env.ACCOUNT_BOOK ? durableAccounts(env.ACCOUNT_BOOK) : null,
      secure: url.protocol === 'https:',
      env,
      store: rubyStore,
      listingsKv: env.LISTINGS_KV || null,
      signatureHeader: request.headers.get('stripe-signature') || '',
      rateLimit,
      searchParams: url.searchParams,
    }))
  }

  if (url.pathname === '/api/waitlist') {
    if (request.method === 'POST') {
      const allowed = await checkRateLimitKey(env.WAITLIST_LIMITER, `waitlist:${networkKey(request.headers.get('cf-connecting-ip') || '')}`)
      if (!allowed) {
        return jsonResponse({ status: 429, json: { error: 'rate_limited', message: 'Too many tries. Wait a minute and try again.' }, cookies: [] })
      }
    }
    return jsonResponse({ ...(await handleWaitlist({ method: request.method, body, db: env.WAITLIST_DB })), cookies: [] })
  }

  let guardCookie = null
  if (url.pathname === '/api/guide' && request.method === 'POST') {
    const token = typeof body?.turnstileToken === 'string' ? body.turnstileToken : ''
    if (body && typeof body === 'object') delete body.turnstileToken
    const guard = await guardChat({
      env,
      ip: request.headers.get('cf-connecting-ip') || '',
      cookieHeader: request.headers.get('cookie') || '',
      token,
      secure: url.protocol === 'https:',
    })
    if (!guard.ok) return jsonResponse({ status: guard.status, json: guard.json, cookies: [] })
    guardCookie = guard.cookie || null
  }

  // Every route that writes a listing is rate limited per IP. A Turnstile token is verified when one is
  // sent; a missing token is not fatal, so a broken in-app-browser challenge never loses a submission.
  if (LISTING_WRITE_PATHS.some((pattern) => pattern.test(url.pathname)) && request.method === 'POST') {
    const token = typeof body?.turnstileToken === 'string' ? body.turnstileToken : ''
    if (body && typeof body === 'object') delete body.turnstileToken
    const guard = await guardListingSubmit({
      env,
      ip: request.headers.get('cf-connecting-ip') || '',
      token,
    })
    if (!guard.ok) return jsonResponse({ status: guard.status, json: guard.json, cookies: [] })
  }

  const result = await handleApi({
    method: request.method,
    pathname: url.pathname,
    body,
    cookieHeader: request.headers.get('cookie') || '',
    origin: request.headers.get('origin') || '',
    requestOrigin: requestOrigin(request.url),
    ip: request.headers.get('cf-connecting-ip') || '',
    key: env.XAI_API_KEY || '',
    secret: env.LEASEPATH_AUTH_SECRET || '',
    googleClientId: env.GOOGLE_CLIENT_ID || '',
    usage: env.USAGE_METER ? durableUsage(env.USAGE_METER) : null,
    accounts: env.ACCOUNT_BOOK ? durableAccounts(env.ACCOUNT_BOOK) : null,
    listingsKv: env.LISTINGS_KV || null,
    listingsAdminToken: env.LISTINGS_ADMIN_TOKEN || '',
    authorization: request.headers.get('authorization') || '',
    searchParams: url.searchParams,
    secure: url.protocol === 'https:',
  })
  if (guardCookie) result.cookies = [...(result.cookies || []), guardCookie]
  return jsonResponse(result)
}

export default {
  async fetch(request, env) {
    try {
      return await route(request, env)
    } catch (error) {
      console.error(JSON.stringify({ message: 'leasepath worker failed', detail: error?.name || 'Error' }))
      return jsonResponse({
        status: 500,
        json: { error: 'server', message: 'LeasePath hit a problem. Try again in a moment. Search and resources still work.' },
        cookies: [],
      })
    }
  },
}
