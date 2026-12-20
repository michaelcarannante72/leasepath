import { rubyFromEmail, sendMode } from './rubyConfig.js'

const FORBIDDEN = /\b(guaranteed|approved|eligible|qualify)\b/i

export function draftInquiry({
  listingTitle,
  listingUrl = '',
  bedrooms = '',
  askingRent = '',
  dollarLimit = '',
  note = '',
  nameProgram = false,
  programName = '',
}) {
  const title = String(listingTitle || 'this apartment').trim().slice(0, 160)
  const lines = [
    'Hello,',
    '',
    'I am Ruby, an AI assistant from LeasePath, writing on behalf of a prospective tenant. LeasePath is a DBA of Michael Carannante.',
    '',
    `The renter asked me to inquire about ${title}.`,
  ]
  if (listingUrl) lines.push(`Listing: ${String(listingUrl).slice(0, 300)}`)
  if (bedrooms) lines.push(`Bedroom size: ${bedrooms}`)
  if (askingRent) lines.push(`Asking rent: $${String(askingRent).replace(/[^\d]/g, '')}`)
  if (dollarLimit) lines.push(`The renter is shopping with a monthly rent limit of $${String(dollarLimit).replace(/[^\d]/g, '')}.`)
  if (nameProgram && programName) {
    lines.push(`The renter asked me to name their voucher program in this message: ${String(programName).slice(0, 40)}.`)
  } else {
    lines.push('The renter can share voucher paperwork with you directly if you need it.')
  }
  if (note) lines.push('', String(note).slice(0, 400))
  lines.push(
    '',
    'Please reply to this LeasePath address. Do not ask the renter to send money before a viewing.',
    '',
    'Thank you,',
    'Ruby',
    'LeasePath',
  )
  const body = lines.join('\n')
  if (FORBIDDEN.test(body)) {
    throw new Error('inquiry_copy')
  }
  return body
}

export function publicInquiry(row) {
  return {
    id: row.id,
    status: row.status,
    listingTitle: row.listingTitle,
    listingUrl: row.listingUrl || '',
    draft: row.draft,
    createdAt: row.createdAt,
    decidedAt: row.decidedAt || '',
    fromEmail: row.fromEmail,
    sendMode: row.sendMode,
  }
}

export async function deliverInquiry({ env, inquiry, fetchImpl = fetch }) {
  const mode = sendMode(env)
  const from = rubyFromEmail(env)
  if (mode !== 'live') {
    return { sent: false, held: true, reason: 'test_mode', fromEmail: from }
  }
  const key = String(env.RESEND_API_KEY || '').trim()
  const to = String(inquiry.landlordEmail || '').trim()
  if (!key || !to || !from.endsWith('@leasepath.app')) {
    return { sent: false, held: true, reason: 'not_configured', fromEmail: from }
  }
  const response = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${key}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: `Ruby at LeasePath <${from}>`,
      to: [to],
      subject: `Apartment inquiry from Ruby at LeasePath: ${inquiry.listingTitle}`.slice(0, 140),
      text: inquiry.draft,
    }),
  })
  if (!response.ok) return { sent: false, held: true, reason: 'send_failed', fromEmail: from }
  return { sent: true, held: false, fromEmail: from }
}
