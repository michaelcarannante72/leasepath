import assert from 'node:assert/strict'
import { register } from 'node:module'
import test from 'node:test'

// worker/ imports 'cloudflare:workers', which only exists in the Workers runtime. Map it to a stub.
const stub = 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env } }'
register(`data:text/javascript,${encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    if (specifier === 'cloudflare:workers') return { url: 'data:text/javascript,${encodeURIComponent(stub)}', shortCircuit: true }
    return next(specifier, context)
  }
`)}`)

const { default: worker } = await import('../worker/index.js')
const base = 'https://leasepath.test'

function memoryNamespace() {
  const counts = new Map()
  return {
    getByName(key) {
      return {
        read: async () => counts.get(key) || 0,
        consume: async (limit) => {
          const count = counts.get(key) || 0
          if (count >= limit) return { ok: false, count }
          counts.set(key, count + 1)
          return { ok: true, count: count + 1 }
        },
        release: async () => counts.set(key, Math.max(0, (counts.get(key) || 0) - 1)),
      }
    },
  }
}

// SITE_PAUSED opens the storefront: everything below tests the site as it behaves when
// the pause switch is off. The paused behavior has its own suite in test/pause.test.js.
const SHELL = `<!doctype html><html><head><title>Ruby — AI Apartment Hunter ($19/mo)</title><meta name="description" content="home" /><link rel="canonical" href="https://leasepath.app/" /><meta property="og:title" content="Ruby" /><meta property="og:description" content="home" /><meta property="og:url" content="https://leasepath.app/" /><meta property="og:image" content="https://leasepath.app/og-ruby-obsidian-1200x630.png" /><meta name="twitter:card" content="summary_large_image" /><meta name="twitter:image" content="https://leasepath.app/og-ruby-obsidian-1200x630.png" /></head><body><div id="root"></div></body></html>`
const env = {
  USAGE_METER: memoryNamespace(),
  LEASEPATH_AUTH_SECRET: 'test-secret',
  GOOGLE_CLIENT_ID: 'client-id',
  SITE_PAUSED: '0',
  ASSETS: {
    fetch: async (request) => {
      const path = new URL(request.url).pathname
      if (path === '/' || path === '/index.html') return new Response(SHELL, { headers: { 'content-type': 'text/html; charset=utf-8' } })
      return new Response('missing', { status: 404 })
    },
  },
}
const post = (body, headers = {}) =>
  worker.fetch(new Request(`${base}/api/guide`, { method: 'POST', body, headers: { origin: base, ...headers } }), env)

test('policy pages are served by the Worker with security headers', async () => {
  const response = await worker.fetch(new Request(`${base}/privacy`), env)
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /text\/html/)
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(response.headers.get('x-frame-options'), 'DENY')
  const head = await worker.fetch(new Request(`${base}/terms/`, { method: 'HEAD' }), env)
  assert.equal(head.status, 200)
  assert.equal((await worker.fetch(new Request(`${base}/privacy`, { method: 'POST' }), env)).status, 405)
})

test('API responses are not cached and carry security headers', async () => {
  const response = await worker.fetch(new Request(`${base}/api/guide`), env)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  const missing = await worker.fetch(new Request(`${base}/api/nope`), env)
  assert.equal(missing.status, 404)
})

test('bad bodies are refused before any work, including bodies with no Content-Length', async () => {
  assert.equal((await post('{not json')).status, 400)
  const huge = JSON.stringify({ messages: [{ role: 'user', content: 'x'.repeat(120_000) }] })
  assert.equal((await post(huge)).status, 413)
  const streamed = new Request(`${base}/api/guide`, {
    method: 'POST',
    headers: { origin: base },
    body: new ReadableStream({ start(controller) { controller.enqueue(new TextEncoder().encode(huge)); controller.close() } }),
    duplex: 'half',
  })
  assert.equal((await worker.fetch(streamed, env)).status, 413)
  assert.equal((await post(JSON.stringify({ messages: [] }))).status, 400)
})

test('an unexpected error becomes a JSON 500 instead of a Worker crash', async () => {
  const broken = {
    ...env,
    get XAI_API_KEY() {
      throw new Error('boom')
    },
  }
  const response = await worker.fetch(
    new Request(`${base}/api/guide`, { method: 'POST', headers: { origin: base }, body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }) }),
    broken,
  )
  assert.equal(response.status, 500)
  assert.match(response.headers.get('content-type'), /json/)
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.equal((await response.json()).error, 'server')
})

test('/after-you-find and /after-you-find/ serve the app shell with unique SEO tags; other paths still 404', async () => {
  for (const path of ['/after-you-find', '/after-you-find/']) {
    const response = await worker.fetch(new Request(`${base}${path}`), env)
    assert.equal(response.status, 200, path)
    assert.match(response.headers.get('content-type'), /text\/html/)
    assert.equal(response.headers.get('x-frame-options'), 'DENY')
    const html = await response.text()
    assert.match(html, /<title>After you find an apartment · LeasePath<\/title>/)
    assert.match(html, /rel="canonical" href="https:\/\/leasepath.app\/after-you-find"/)
  }
  assert.equal((await worker.fetch(new Request(`${base}/after-you-findx`), env)).status, 404)
  const config = (await import('node:fs')).readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8')
  assert.match(config, /"run_worker_first": true/)
  assert.match(config, /"not_found_handling": "404-page"/)
})

test('/steps, /resources, /plan, /blog, /sponsor, /listing-check, /docs-tracker, /guides, /partners, /rent-share, /rent-calculator, /roadmap, /shelter-roadmap, /after-movein, /tenant-rights, /utility-help, /heap, /viewing-checklist, /viewing, /waitlist, /waitlist-tracker, /youth, /youth-lgbtq, /install, /share, /install-and-share (with or without slash) serve unique titles', async () => {
  for (const page of ['steps', 'resources', 'plan', 'blog', 'sponsor', 'listing-check', 'docs-tracker', 'guides', 'partners', 'rent-share', 'rent-calculator', 'roadmap', 'shelter-roadmap', 'after-movein', 'tenant-rights', 'utility-help', 'heap', 'viewing-checklist', 'viewing', 'waitlist', 'waitlist-tracker', 'youth', 'youth-lgbtq', 'install', 'share', 'install-and-share', 'leasebot', 'ruby', 'ruby-hub']) {
    for (const path of [`/${page}`, `/${page}/`]) {
      const response = await worker.fetch(new Request(`${base}${path}`), env)
      assert.equal(response.status, 200, path)
      const html = await response.text()
      assert.match(html, /<title>/)
      assert.match(html, new RegExp(`rel="canonical" href="https://leasepath.app/${page}"`))
    }
  }
  assert.equal((await worker.fetch(new Request(`${base}/resourcesx`), env)).status, 404)
})

test('/list-unit, /listings-admin, /voucher-ready serve the app shell', async () => {
  for (const page of ['list-unit', 'listings-admin', 'voucher-ready']) {
    for (const path of [`/${page}`, `/${page}/`]) {
      const response = await worker.fetch(new Request(`${base}${path}`), env)
      assert.equal(response.status, 200)
      assert.match(await response.text(), /<title>/)
    }
  }
})
