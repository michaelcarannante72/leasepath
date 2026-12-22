import { rubyFromEmail } from './rubyConfig.js'
import { sanitizeMemoryListing, stripProgramWords } from './rubyMemory.js'
import { sanitizePrefs } from './rubyStore.js'

const FORBIDDEN = /\b(guaranteed|approved|eligible|qualify)\b/i
const PROGRAM_NAMES = /\b(hasa|cityfheps|city\s*fheps|section\s*8|fheps|housing\s+voucher|voucher)\b/i
const HUB_URL = 'https://leasepath.app/#/ruby-hub'
const SUBJECT = 'Your LeasePath Ruby call summary'
const CONFIRM_LINE = 'Open each link to confirm current availability and terms.'
const AI_DISCLOSURE =
  'Ruby is an AI assistant from LeasePath, not a person, not a broker, and not a government agency. LeasePath is a DBA of Michael Carannante.'

export const SUMMARY_EMAIL_SUBJECT = SUBJECT
export const SUMMARY_EMAIL_HUB_URL = HUB_URL

export function summaryEmailMode(env = {}) {
  const flag = String(env.RUBY_SUMMARY_EMAIL || '').trim().toLowerCase()
  if (['0', 'false', 'off', 'no', 'test'].includes(flag)) return 'off'
  return 'live'
}

export function formatRent(rent) {
  const amount = Number(rent)
  if (!Number.isFinite(amount) || amount <= 0) return ''
  return `$${Math.round(amount).toLocaleString('en-US')}/mo`
}

export function sanitizeCallSessionId(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  return raw.replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 80)
}

function htmlEscape(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function safeListingUrl(url) {
  const raw = String(url || '').trim()
  if (!/^https?:\/\//i.test(raw)) return ''
  return raw.slice(0, 300)
}

function bedroomLabel(bedrooms) {
  const value = String(bedrooms || '').trim().toLowerCase()
  if (!value) return ''
  if (value === 'studio') return 'Studio'
  if (/^[0-4]$/.test(value)) return `${value} bed`
  return stripProgramWords(bedrooms).slice(0, 24)
}

function listingMeta(listing) {
  const neighborhood = [listing.neighborhood, listing.borough].filter(Boolean).join(', ')
  const beds = bedroomLabel(listing.bedrooms)
  const sqft = listing.sqft ? `${Number(listing.sqft).toLocaleString('en-US')} sq ft` : ''
  return [neighborhood, beds, sqft].filter(Boolean).join(' · ')
}

function listingHeading(listing) {
  return listing.address || listing.title || 'Apartment'
}

function prefsRecap(session = {}) {
  const prefs = sanitizePrefs(session)
  const budget = prefs.dollarLimit ? `$${Number(prefs.dollarLimit).toLocaleString('en-US')}/mo` : 'not set'
  const beds = bedroomLabel(prefs.bedrooms) || 'not set'
  const places = [...prefs.boroughs, prefs.neighborhoods].filter(Boolean).join(', ') || 'NYC'
  return { budget, beds, places, prefs }
}

function cleanCopy(value) {
  return stripProgramWords(value).replace(/\b(guaranteed|approved|eligible|qualify)\b/gi, ' ').replace(/\s+/g, ' ').trim()
}

function safeListing(listing) {
  const clean = sanitizeMemoryListing(listing)
  return {
    ...clean,
    title: cleanCopy(clean.title) || 'Apartment',
    address: cleanCopy(clean.address),
    neighborhood: cleanCopy(clean.neighborhood),
    borough: cleanCopy(clean.borough),
  }
}

function assertSafeCopy(text) {
  if (FORBIDDEN.test(text) || PROGRAM_NAMES.test(text)) {
    throw new Error('summary_email_copy')
  }
}

export function buildSummaryEmail(session = {}) {
  const listings = (Array.isArray(session.listings) ? session.listings : [])
    .slice(0, 12)
    .map(safeListing)
  const recap = prefsRecap(session)
  const summary = cleanCopy(session.summary || session.message || '')
  const foundLine = listings.length
    ? `Ruby pulled ${listings.length} apartment${listings.length === 1 ? '' : 's'} during this call.`
    : 'This was a short call, and Ruby did not pull apartments this time.'

  const textLines = [
    'Your LeasePath Ruby call summary',
    '',
    foundLine,
    `Search recap: monthly rent limit ${recap.budget}, bedrooms ${recap.beds}, area ${recap.places}.`,
    summary ? `Notes: ${summary}` : '',
    '',
  ]

  if (listings.length) {
    textLines.push('Apartments discussed:')
    listings.forEach((listing, index) => {
      const rent = formatRent(listing.rent)
      const heading = listingHeading(listing)
      const meta = listingMeta(listing)
      const url = safeListingUrl(listing.url)
      textLines.push(`${index + 1}. ${[rent, heading].filter(Boolean).join(' · ')}`)
      if (meta) textLines.push(`   ${meta}`)
      if (url) textLines.push(`   ${url}`)
    })
    textLines.push('', CONFIRM_LINE, '')
  }

  textLines.push(
    'Next steps:',
    listings.length
      ? '- Open each listing and confirm the rent, availability, and terms yourself.'
      : '- Jump back on a call with Ruby anytime and ask her to search again.',
    '- Review any drafted landlord inquiries or calls waiting in Ruby Hub.',
    '- Open Ruby Hub: ' + HUB_URL,
    '',
    AI_DISCLOSURE,
    'LeasePath does not decide a rent, an apartment, or a housing case. Confirm every listing with the landlord or broker.',
  )

  const text = textLines.filter((line, index, rows) => line !== '' || rows[index - 1] !== '').join('\n').trim() + '\n'

  const listingHtml = listings.length
    ? `<h2 style="margin:24px 0 8px;font-size:18px;color:#111827;">Apartments discussed</h2>
      ${listings.map((listing) => {
        const rent = formatRent(listing.rent)
        const heading = htmlEscape(listingHeading(listing))
        const title = htmlEscape(listing.title || 'Apartment')
        const meta = htmlEscape(listingMeta(listing))
        const url = safeListingUrl(listing.url)
        const link = url
          ? `<p style="margin:8px 0 0;"><a href="${htmlEscape(url)}" style="color:#be123c;word-break:break-all;">${htmlEscape(url)}</a></p>`
          : ''
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px;border:1px solid #e5e7eb;border-radius:12px;">
          <tr><td style="padding:14px 16px;">
            <p style="margin:0;font-size:16px;font-weight:700;color:#111827;">${rent ? `${htmlEscape(rent)} · ` : ''}${heading}</p>
            ${listing.address && listing.title ? `<p style="margin:4px 0 0;color:#4b5563;">${title}</p>` : ''}
            ${meta ? `<p style="margin:4px 0 0;color:#4b5563;">${meta}</p>` : ''}
            ${link}
          </td></tr>
        </table>`
      }).join('\n')}
      <p style="margin:8px 0 0;color:#6b7280;font-size:13px;">${htmlEscape(CONFIRM_LINE)}</p>`
    : `<p style="margin:16px 0 0;color:#374151;">No apartments were pulled on this call. You can call Ruby again and ask her to search with your saved rent limit, bedrooms, and neighborhoods.</p>`

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${htmlEscape(SUBJECT)}</title>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:16px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:24px 20px;">
          <tr>
            <td>
              <p style="margin:0 0 8px;color:#be123c;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;">LeasePath Ruby</p>
              <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;">Your call summary</h1>
              <p style="margin:0 0 8px;color:#374151;">${htmlEscape(foundLine)}</p>
              <p style="margin:0;color:#374151;">Search recap: monthly rent limit ${htmlEscape(recap.budget)}, bedrooms ${htmlEscape(recap.beds)}, area ${htmlEscape(recap.places)}.</p>
              ${summary ? `<p style="margin:8px 0 0;color:#4b5563;">${htmlEscape(summary)}</p>` : ''}
              ${listingHtml}
              <h2 style="margin:24px 0 8px;font-size:18px;color:#111827;">Next steps</h2>
              <ul style="margin:0;padding-left:20px;color:#374151;">
                <li style="margin:0 0 6px;">${listings.length ? 'Open each listing and confirm the rent, availability, and terms yourself.' : 'Jump back on a call with Ruby anytime and ask her to search again.'}</li>
                <li style="margin:0 0 6px;">Review any drafted landlord inquiries or calls waiting in Ruby Hub.</li>
                <li style="margin:0 0 6px;">Call Ruby again whenever you want to keep hunting.</li>
              </ul>
              <p style="margin:20px 0;">
                <a href="${HUB_URL}" style="display:inline-block;background:#be123c;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:999px;font-weight:700;">Open Ruby Hub</a>
              </p>
              <p style="margin:16px 0 0;color:#6b7280;font-size:13px;">${htmlEscape(AI_DISCLOSURE)}</p>
              <p style="margin:8px 0 0;color:#6b7280;font-size:13px;">LeasePath does not decide a rent, an apartment, or a housing case. Confirm every listing with the landlord or broker.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`

  assertSafeCopy(`${SUBJECT}\n${text}\n${html}`)
  return { subject: SUBJECT, text, html }
}

export async function deliverSummaryEmail({ env = {}, to = '', session = {}, fetchImpl = fetch } = {}) {
  const from = rubyFromEmail(env)
  const recipient = String(to || '').trim().toLowerCase()
  if (summaryEmailMode(env) !== 'live') {
    return { status: 'skipped_opt_out', sent: false, fromEmail: from, to: recipient }
  }
  if (!recipient || !recipient.includes('@')) {
    return { status: 'skipped_no_email', sent: false, fromEmail: from, to: '' }
  }
  const key = String(env.RESEND_API_KEY || '').trim()
  if (!key) {
    return { status: 'skipped_no_api_key', sent: false, fromEmail: from, to: recipient }
  }

  let email
  try {
    email = buildSummaryEmail(session)
  } catch {
    return { status: 'failed', sent: false, fromEmail: from, to: recipient, reason: 'copy' }
  }

  try {
    const response = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from: `Ruby at LeasePath <${from}>`,
        to: [recipient],
        subject: email.subject,
        html: email.html,
        text: email.text,
      }),
    })
    if (!response?.ok) {
      return { status: 'failed', sent: false, fromEmail: from, to: recipient, reason: 'send_failed' }
    }
    return { status: 'sent', sent: true, fromEmail: from, to: recipient }
  } catch {
    return { status: 'failed', sent: false, fromEmail: from, to: recipient, reason: 'send_failed' }
  }
}
