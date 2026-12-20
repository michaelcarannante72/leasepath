import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('every fixed hash page in App.jsx has a clean /path that 301s to it', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const parse = app.slice(app.indexOf('function parseHash'), app.indexOf('export default function App'))
  const pages = [...parse.matchAll(/'\/([a-z0-9-]+)'/g)].map((m) => m[1])
  // /search is the server-rendered SEO search index, not a redirect.
  const worker = readFileSync(new URL('../worker/index.js', import.meta.url), 'utf8')
  const list = worker.match(/const SHARE_PAGES = \[([^\]]*)\]/)[1]
  const shared = new Set([...list.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]))
  // Taken down on purpose: these hash links just land on the home page and have no clean path.
  const TAKEN_DOWN = new Set(['quiz', 'start', 'housing-connect'])
  const missing = [...new Set(pages)].filter((page) => page !== 'search' && !TAKEN_DOWN.has(page) && !shared.has(page))
  assert.deepEqual(missing, [])
})

test('every SHARE_PAGES path (and its trailing-slash form) is in wrangler.jsonc run_worker_first', () => {
  const worker = readFileSync(new URL('../worker/index.js', import.meta.url), 'utf8')
  const list = worker.match(/const SHARE_PAGES = \[([^\]]*)\]/)[1]
  const pages = [...list.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1])
  assert.ok(pages.length > 10)
  const wrangler = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8')
  const first = JSON.parse(wrangler.match(/"run_worker_first":\s*(\[[^\]]*\])/)[1])
  const OPTIONAL_SLASH = new Set(['income-prescreen', 'caseworker-pack', 'inspection-prep', 'scam-alerts', 'moving-help'])
  const missing = pages.flatMap((page) => OPTIONAL_SLASH.has(page) ? [`/${page}`] : [`/${page}`, `/${page}/`]).filter((path) => !first.includes(path))
  assert.deepEqual(missing, [])
  assert.ok(first.length <= 100, `run_worker_first has ${first.length} rules`)
})
