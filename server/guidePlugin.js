import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { loadEnv } from 'vite'
import { handleApi } from './api.js'
import { handleRubyApi, isRubyPath } from './rubyApi.js'
import { createMemoryRubyStore } from './rubyStore.js'
import { policyHtml, policySlug } from './policyPages.js'
import { createFileAccounts } from './accounts.js'
import { createFileUsage } from './usage.js'

const rubyStore = createMemoryRubyStore()

function serverEnv(config) {
  const loaded = loadEnv(config.mode, config.envDir || process.cwd(), '')
  const pick = (name) => process.env[name] || loaded[name] || ''
  return {
    key: pick('XAI_API_KEY'),
    secret: pick('LEASEPATH_AUTH_SECRET'),
    googleClientId: pick('GOOGLE_CLIENT_ID'),
    XAI_API_KEY: pick('XAI_API_KEY'),
    NUANCE_API_KEY: pick('NUANCE_API_KEY'),
    NUANCE_PERSONA_ID: pick('NUANCE_PERSONA_ID') || 'mira',
    RUBY_COMP_EMAILS: pick('RUBY_COMP_EMAILS'),
    STRIPE_SECRET_KEY: pick('STRIPE_SECRET_KEY'),
    STRIPE_WEBHOOK_SECRET: pick('STRIPE_WEBHOOK_SECRET'),
    STRIPE_RUBY_PRICE_ID: pick('STRIPE_RUBY_PRICE_ID'),
    RUBY_PRICE_LABEL: pick('RUBY_PRICE_LABEL') || '$19/month',
    RUBY_MINUTES_PER_MONTH: pick('RUBY_MINUTES_PER_MONTH') || '30',
    RUBY_SEND_MODE: pick('RUBY_SEND_MODE') || 'test',
    RUBY_FROM_EMAIL: pick('RUBY_FROM_EMAIL') || 'ruby@leasepath.app',
    RESEND_API_KEY: pick('RESEND_API_KEY'),
    TWILIO_CALL_MODE: pick('TWILIO_CALL_MODE') || 'test',
    TWILIO_ACCOUNT_SID: pick('TWILIO_ACCOUNT_SID'),
    TWILIO_API_KEY_SID: pick('TWILIO_API_KEY_SID'),
    TWILIO_AUTH_TOKEN: pick('TWILIO_AUTH_TOKEN'),
    TWILIO_PHONE_NUMBER: pick('TWILIO_PHONE_NUMBER'),
  }
}

async function authSecret(config) {
  const env = serverEnv(config)
  if (env.secret) return env.secret
  const file = join(config.root || process.cwd(), '.data', 'auth-secret')
  try {
    const existing = (await readFile(file, 'utf8')).trim()
    if (existing) return existing
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error
  }
  const secret = randomBytes(32).toString('hex')
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, secret)
  return secret
}

function readRaw(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > 2_000_000) {
        reject(Object.assign(new Error('too large'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function send(res, result) {
  res.statusCode = result.status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', result.cacheControl || 'no-store')
  if (result.cookies?.length) res.setHeader('Set-Cookie', result.cookies)
  res.end(result.status === 204 ? '' : JSON.stringify(result.json))
}

export function guidePlugin() {
  const attach = (server) => {
    const root = server.config.root || process.cwd()
    const io = { readFile, writeFile, mkdir, dirname }
    const usage = createFileUsage(join(root, '.data', 'usage.json'), io)
    const accounts = createFileAccounts(join(root, '.data', 'accounts.json'), io)
    let secretPromise
    server.middlewares.use(async (req, res, next) => {
      const path = (req.url || '').split('?')[0]
      const slug = policySlug(path)
      if (slug) {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          res.statusCode = 405
          res.setHeader('allow', 'GET, HEAD')
          res.end()
          return
        }
        const html = policyHtml(slug)
        res.statusCode = 200
        res.setHeader('content-type', 'text/html; charset=utf-8')
        res.setHeader('cache-control', 'public, max-age=300')
        res.end(req.method === 'HEAD' ? undefined : html)
        return
      }
      if (!path.startsWith('/api/')) {
        next()
        return
      }
      try {
        if (!secretPromise) secretPromise = authSecret(server.config)
        const env = serverEnv(server.config)
        const secret = await secretPromise
        const host = req.headers.host || 'localhost'
        const proto = req.headers['x-forwarded-proto'] || 'http'
        const raw = req.method === 'POST' || req.method === 'PUT' ? await readRaw(req) : ''
        let body = {}
        if (raw && path !== '/api/billing/webhook' && !path.startsWith('/api/ruby/twilio/')) {
          try {
            body = JSON.parse(raw)
          } catch {
            send(res, { status: 400, json: { error: 'bad_request', message: 'That question could not be sent. Shorten it and try again.' }, cookies: [] })
            return
          }
        }
        if (isRubyPath(path)) {
          const result = await handleRubyApi({
            method: req.method,
            pathname: path,
            body,
            rawBody: raw,
            cookieHeader: req.headers.cookie || '',
            origin: req.headers.origin || '',
            requestOrigin: `${proto}://${host}`,
            ip: req.socket?.remoteAddress || '',
            secret,
            googleClientId: env.googleClientId,
            usage,
            accounts,
            secure: proto === 'https',
            env,
            store: rubyStore,
            signatureHeader: req.headers['stripe-signature'] || '',
            searchParams: new URL(req.url || '/', `${proto}://${host}`).searchParams,
          })
          if (result.raw) {
            res.statusCode = result.status
            res.setHeader('Content-Type', result.raw.headers.get('content-type') || 'text/xml; charset=utf-8')
            res.setHeader('Cache-Control', 'no-store')
            res.end(req.method === 'HEAD' ? undefined : await result.raw.text())
            return
          }
          send(res, result)
          return
        }
        const result = await handleApi({
          method: req.method,
          pathname: path,
          body,
          cookieHeader: req.headers.cookie || '',
          origin: req.headers.origin || '',
          requestOrigin: `${proto}://${host}`,
          ip: req.socket?.remoteAddress || '',
          key: env.key,
          secret,
          googleClientId: env.googleClientId,
          usage,
          accounts,
          secure: proto === 'https',
        })
        send(res, result)
      } catch (error) {
        const status = error?.status
        if (status === 400 || status === 413) {
          send(res, { status, json: { error: 'bad_request', message: 'That question could not be sent. Shorten it and try again.' }, cookies: [] })
          return
        }
        send(res, { status: 502, json: { error: 'upstream', message: 'The assistant did not answer. Try again in a moment.' }, cookies: [] })
      }
    })
  }

  return {
    name: 'leasepath-guide',
    configureServer: attach,
    configurePreviewServer: attach,
  }
}
