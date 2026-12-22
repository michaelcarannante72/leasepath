import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { isSpaPath, seoForPath } from '../src/seo.js'

test('every fixed hash page in App.jsx has a clean /path the Worker can serve', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const parse = app.slice(app.indexOf('function parseHash'), app.indexOf('export default function App'))
  const pages = [...parse.matchAll(/'\/([a-z0-9-]+)'/g)].map((m) => m[1])
  const TAKEN_DOWN = new Set(['quiz', 'start', 'housing-connect'])
  const missing = [...new Set(pages)].filter((page) => page !== 'search' && !TAKEN_DOWN.has(page) && !isSpaPath(`/${page}`))
  assert.deepEqual(missing, [])
  assert.ok(seoForPath('/ruby'))
  assert.ok(seoForPath('/ruby-hub'))
})

test('the Worker runs first so public paths can carry unique SEO tags', () => {
  const wrangler = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8')
  assert.match(wrangler, /"run_worker_first": true/)
})
