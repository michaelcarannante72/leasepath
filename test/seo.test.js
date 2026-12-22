import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { register } from 'node:module'
import test from 'node:test'
import { isSpaPath, robotsTxt, seoForPath, sitemapPaths, sitemapXml } from '../src/seo.js'
import { injectSeo } from '../server/seoHtml.js'

const stub = 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env } }'
register(`data:text/javascript,${encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    if (specifier === 'cloudflare:workers') return { url: 'data:text/javascript,${encodeURIComponent(stub)}', shortCircuit: true }
    return next(specifier, context)
  }
`)}`)

const { default: worker } = await import('../worker/index.js')
const base = 'https://leasepath.test'
const SHELL = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const env = {
  USAGE_METER: { getByName() { return { read: async () => 0, consume: async () => ({ ok: true, count: 1 }), release: async () => {} } } },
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

test('robots.txt allows the site and points at the sitemap', () => {
  const robots = readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8')
  assert.match(robots, /User-agent: \*/)
  assert.match(robots, /Allow: \//)
  assert.match(robots, /Sitemap: https:\/\/leasepath\.app\/sitemap\.xml/)
  assert.equal(robotsTxt().includes('Sitemap: https://leasepath.app/sitemap.xml'), true)
})

test('sitemap lists only real public routes', () => {
  const xml = sitemapXml()
  for (const path of sitemapPaths()) {
    assert.equal(isSpaPath(path) || path === '/privacy' || path === '/terms' || path.startsWith('/search'), true, path)
    if (path !== '/privacy' && path !== '/terms' && !path.startsWith('/search')) {
      assert.ok(seoForPath(path), path)
    }
    assert.match(xml, new RegExp(`<loc>https://leasepath\\.app${path === '/' ? '/' : path.replaceAll('/', '\\/')}</loc>`))
  }
  assert.doesNotMatch(xml, /\/quiz|\/housing-connect|\/listings-admin|\/edit-listing/)
})

test('Worker serves robots.txt and sitemap.xml with the right content types', async () => {
  const robots = await worker.fetch(new Request(`${base}/robots.txt`), env)
  assert.equal(robots.status, 200)
  assert.match(robots.headers.get('content-type'), /text\/plain/)
  assert.match(await robots.text(), /Sitemap: https:\/\/leasepath\.app\/sitemap\.xml/)
  const sitemap = await worker.fetch(new Request(`${base}/sitemap.xml`), env)
  assert.equal(sitemap.status, 200)
  assert.match(sitemap.headers.get('content-type'), /application\/xml/)
  assert.match(await sitemap.text(), /https:\/\/leasepath\.app\/ruby/)
})

test('Worker injects unique title, canonical, and Open Graph tags for /ruby and /handbook', async () => {
  for (const path of ['/ruby', '/handbook', '/pricing']) {
    const response = await worker.fetch(new Request(`${base}${path}`), env)
    assert.equal(response.status, 200, path)
    const html = await response.text()
    const seo = seoForPath(path)
    assert.match(html, new RegExp(`<title>${seo.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</title>`))
    assert.match(html, new RegExp(`rel="canonical" href="${seo.canonical}"`))
    assert.match(html, /property="og:title"/)
    assert.match(html, /application\/ld\+json/)
  }
})

test('injectSeo rewrites the shell without dropping the app root', () => {
  const html = injectSeo(SHELL, '/ruby')
  assert.match(html, /Talk to Ruby/)
  assert.match(html, /id="root"/)
})
