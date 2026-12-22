import { prefsContainProgram } from './rubyStore.js'

const PROGRAM_WORDS = /\b(hasa|cityfheps|city\s*fheps|section\s*8|fheps|housing\s+voucher|voucher)\b/gi
const PROGRAM_DETECT = /\b(hasa|cityfheps|city\s*fheps|section\s*8|fheps|housing\s+voucher|voucher)\b/i
const FORBIDDEN = /\b(guaranteed|approved|eligible|qualify)\b/i

export const CALL_PRESETS = {
  pets: 'Does this apartment accept pets?',
  available: 'Is this unit still available?',
  viewing: 'What viewing times are available?',
  apply: 'What are the application steps?',
}

export const AI_DISCLOSURE =
  'Hello, I am Ruby, an AI assistant calling on behalf of a prospective renter through LeasePath. LeasePath is a DBA of Michael Carannante. I am not a person, not a broker, and not a government agency.'

export function twilioCallMode(env = {}) {
  const requested = String(env.TWILIO_CALL_MODE || 'test').trim().toLowerCase()
  const phone = String(env.TWILIO_PHONE_NUMBER || '').trim()
  const token = String(env.TWILIO_AUTH_TOKEN || '').trim()
  const account = String(env.TWILIO_ACCOUNT_SID || '').trim()
  if (requested === 'live' && phone && token && account) return 'live'
  return 'test'
}

export function twilioAuthUser(env = {}) {
  return String(env.TWILIO_API_KEY_SID || env.TWILIO_ACCOUNT_SID || '').trim()
}

export function sanitizePhone(value) {
  const raw = String(value || '').trim()
  const digits = raw.replace(/[^\d]/g, '')
  if (digits.length === 10) return `+1${digits}`
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`
  if (raw.startsWith('+') && digits.length >= 10 && digits.length <= 15) return `+${digits}`
  return ''
}

export function phoneFromContact(contact) {
  const match = String(contact || '').match(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/)
  return match ? sanitizePhone(match[0]) : ''
}

export function sanitizeQuestion(value) {
  return String(value || '')
    .replace(PROGRAM_WORDS, ' ')
    .replace(/[<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 280)
}

export function callBodyHasProgram(body) {
  if (prefsContainProgram(body)) return true
  if (!body || typeof body !== 'object') return false
  return Object.entries(body).some(([key, value]) => {
    if (String(key).toLowerCase() === 'mentionvoucher') return false
    if (PROGRAM_DETECT.test(String(key))) return true
    if (typeof value === 'string') return PROGRAM_DETECT.test(value)
    return PROGRAM_DETECT.test(JSON.stringify(value || ''))
  })
}

export function draftCallQuestion({ question, preset, mentionVoucher = false } = {}) {
  const presetText = CALL_PRESETS[String(preset || '').trim()] || ''
  const custom = sanitizeQuestion(question)
  const asked = custom || presetText || CALL_PRESETS.available
  if (FORBIDDEN.test(asked)) {
    throw new Error('call_copy')
  }
  const lines = [asked]
  if (mentionVoucher === true) {
    lines.push('The renter asked me to mention that they have a housing voucher and can share paperwork directly.')
  }
  const text = lines.join(' ')
  if (FORBIDDEN.test(text)) throw new Error('call_copy')
  return text
}

export function publicCall(row) {
  const status = row?.status || 'pending'
  const labels = {
    pending: 'Pending Approval',
    calling: 'Calling',
    completed: 'Completed',
    simulated: 'Test Mode Simulated',
    failed: 'Failed',
    declined: 'Declined',
    placing: 'Calling',
  }
  return {
    id: row.id,
    status,
    statusLabel: labels[status] || status,
    listingTitle: row.listingTitle || '',
    listingUrl: row.listingUrl || '',
    phone: row.phone || '',
    question: row.question || '',
    summary: row.summary || '',
    duration: Number(row.duration) || 0,
    createdAt: row.createdAt || '',
    decidedAt: row.decidedAt || '',
    callMode: row.callMode || 'test',
    testMode: row.callMode !== 'live' || status === 'simulated',
  }
}

export function publicSession(row) {
  return {
    id: row.id,
    startedAt: row.startedAt || '',
    endedAt: row.endedAt || '',
    dollarLimit: row.dollarLimit || '',
    bedrooms: row.bedrooms || '',
    boroughs: Array.isArray(row.boroughs) ? row.boroughs : [],
    neighborhoods: row.neighborhoods || '',
    listings: Array.isArray(row.listings) ? row.listings : [],
    message: row.message || '',
    summary: row.summary || '',
    summaryEmailStatus: row.summaryEmailStatus || '',
    summaryEmailTo: row.summaryEmailTo || '',
    summaryEmailSentAt: row.summaryEmailSentAt || '',
  }
}

function xmlEscape(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

export function landlordCallTwiml({ question, gatherUrl, recordUrl }) {
  const asked = xmlEscape(sanitizeQuestion(question) || CALL_PRESETS.available)
  const gather = xmlEscape(gatherUrl)
  const record = xmlEscape(recordUrl)
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">${xmlEscape(AI_DISCLOSURE)} The renter asked me to ask: ${asked}</Say>
  <Gather input="speech dtmf" timeout="6" speechTimeout="auto" action="${gather}" method="POST">
    <Say voice="Polly.Joanna">Please share what you can after the tone. You can also hang up if you prefer not to answer an AI assistant.</Say>
  </Gather>
  <Record maxLength="45" playBeep="true" action="${record}" method="POST" />
  <Say voice="Polly.Joanna">Thank you for your time. Goodbye.</Say>
</Response>
`
}

export function gatherAckTwiml() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">Thank you. I will share that with the renter. Goodbye.</Say>
</Response>
`
}

export function simulatedSummary({ listingTitle, phone, question }) {
  return `Test Mode: Ruby simulated a call to ${phone} about ${listingTitle}. Question asked: ${question} Sample office reply: please confirm viewing times on the listing page and apply through the landlord or broker. No live call was placed.`
}

export async function signCallToken({ secret, callId, bookId }) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(String(secret || 'leasepath-call')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${callId}:${bookId}`))
  return [...new Uint8Array(sig)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function verifyCallToken({ secret, callId, bookId, sig }) {
  const expected = await signCallToken({ secret, callId, bookId })
  const given = String(sig || '')
  if (expected.length !== given.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i)
  return diff === 0
}

export function parseFormBody(raw) {
  const params = new URLSearchParams(String(raw || ''))
  const body = {}
  for (const [key, value] of params.entries()) body[key] = value
  return body
}

export async function placeTwilioCall({ env, call, twimlUrl, statusUrl, fetchImpl = fetch }) {
  const account = String(env.TWILIO_ACCOUNT_SID || '').trim()
  const user = twilioAuthUser(env)
  const token = String(env.TWILIO_AUTH_TOKEN || '').trim()
  const from = String(env.TWILIO_PHONE_NUMBER || '').trim()
  if (!account || !user || !token || !from) {
    return { ok: false, error: 'not_configured' }
  }
  const payload = new URLSearchParams({
    To: call.phone,
    From: from,
    Url: twimlUrl,
    Method: 'POST',
    StatusCallback: statusUrl,
    StatusCallbackMethod: 'POST',
    StatusCallbackEvent: 'initiated ringing answered completed',
  })
  const response = await fetchImpl(`https://api.twilio.com/2010-04-01/Accounts/${account}/Calls.json`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${btoa(`${user}:${token}`)}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: payload.toString(),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.sid) {
    return { ok: false, error: 'twilio_failed', detail: data.message || data.error_message || '' }
  }
  return { ok: true, sid: data.sid, status: data.status || 'queued' }
}

export function mapTwilioStatus(status) {
  const value = String(status || '').toLowerCase()
  if (value === 'completed') return 'completed'
  if (['busy', 'failed', 'no-answer', 'canceled'].includes(value)) return 'failed'
  if (['queued', 'initiated', 'ringing', 'in-progress', 'answered'].includes(value)) return 'calling'
  return ''
}
