import { sanitizePrefs } from './rubyStore.js'

const PROGRAM_WORDS = /\b(hasa|cityfheps|city\s*fheps|section\s*8|fheps|housing\s+voucher|voucher)\b/gi

export function stripProgramWords(value) {
  return String(value || '')
    .replace(PROGRAM_WORDS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function sanitizeMemoryListing(listing = {}) {
  return {
    id: String(listing?.id || '').slice(0, 80),
    title: stripProgramWords(listing?.title || 'Apartment').slice(0, 160) || 'Apartment',
    address: stripProgramWords(listing?.address || '').slice(0, 160),
    url: String(listing?.url || '').slice(0, 300),
    rent: listing?.rent ?? null,
    bedrooms: String(listing?.bedrooms || '').slice(0, 12),
    neighborhood: stripProgramWords(listing?.neighborhood || '').slice(0, 80),
    borough: String(listing?.borough || '').slice(0, 40),
    contact: stripProgramWords(listing?.contact || '').slice(0, 120),
    summary: stripProgramWords(listing?.summary || '').slice(0, 280),
    source: String(listing?.source || '').slice(0, 80),
    sqft: listingSqft(listing),
  }
}

function listingSqft(listing = {}) {
  const direct = Number(listing?.sqft ?? listing?.sqFt ?? listing?.squareFeet)
  if (Number.isFinite(direct) && direct > 0) return Math.round(direct)
  const match = `${listing?.title || ''} ${listing?.summary || ''}`.match(/\b(\d{3,4})\s*(?:sq\.?\s*ft|square feet)\b/i)
  return match ? Number(match[1]) : null
}

export function sanitizeTranscriptExcerpt(rows) {
  const list = Array.isArray(rows) ? rows : []
  return list.slice(-12).map((row) => ({
    role: row?.role === 'you' ? 'you' : 'ruby',
    text: stripProgramWords(row?.text || '').slice(0, 240),
  })).filter((row) => row.text)
}

export function buildCallSummary({
  dollarLimit = '',
  bedrooms = '',
  boroughs = [],
  neighborhoods = '',
  listings = [],
  message = '',
  transcript = [],
} = {}) {
  const prefs = sanitizePrefs({ dollarLimit, bedrooms, boroughs, neighborhoods })
  const places = [...prefs.boroughs, prefs.neighborhoods].filter(Boolean).join(', ') || 'NYC'
  const found = Array.isArray(listings) ? listings.slice(0, 6) : []
  const listingLine = found.length
    ? `Found ${found.length} apartment${found.length === 1 ? '' : 's'}: ${found.map((row) => {
      const rent = row.rent ? `$${Number(row.rent).toLocaleString('en-US')}` : ''
      const place = row.neighborhood || row.address || row.title
      return [rent, place].filter(Boolean).join(' ')
    }).join('; ')}.`
    : 'No apartments were saved from that call.'
  const budget = prefs.dollarLimit ? `$${prefs.dollarLimit}` : 'not set'
  const beds = prefs.bedrooms || 'not set'
  const excerpt = sanitizeTranscriptExcerpt(transcript)
    .map((row) => `${row.role === 'you' ? 'Renter' : 'Ruby'}: ${row.text}`)
    .join(' ')
    .slice(0, 400)
  const note = stripProgramWords(message).slice(0, 240)
  return stripProgramWords([
    `Last hunt: budget ${budget}, bedrooms ${beds}, area ${places}.`,
    listingLine,
    note,
    excerpt,
  ].filter(Boolean).join(' ')).slice(0, 900)
}

export function rubyMemoryPrompt(state = {}) {
  const prefs = sanitizePrefs(state)
  const summary = stripProgramWords(state.memorySummary || state.lastSummary || '').slice(0, 900)
  const listings = Array.isArray(state.lastListings) ? state.lastListings.slice(0, 6) : []
  if (!prefs.dollarLimit && !prefs.bedrooms && !summary && !listings.length) return ''
  const places = [...(prefs.boroughs || []), prefs.neighborhoods].filter(Boolean).join(', ') || 'not set'
  const listingLines = listings.map((row, index) => {
    const rent = row.rent ? `$${Number(row.rent).toLocaleString('en-US')}/mo` : 'rent unknown'
    const place = [row.address, row.neighborhood, row.borough].filter(Boolean).join(', ')
    return `${index + 1}. ${row.title || 'Apartment'} · ${rent}${place ? ` · ${place}` : ''}${row.url ? ` · ${row.url}` : ''}`
  })
  return [
    'Returning renter memory. Pick up where the last call left off. Do not ask for facts you already have unless the renter wants to change them.',
    prefs.dollarLimit ? `Saved monthly dollar limit: $${prefs.dollarLimit}.` : '',
    prefs.bedrooms ? `Saved bedroom size: ${prefs.bedrooms}.` : '',
    `Saved NYC area: ${places}.`,
    summary ? `Last call summary: ${summary}` : '',
    listingLines.length ? `Recently found listings:\n${listingLines.join('\n')}` : '',
    'Never mention or store a housing program name.',
  ].filter(Boolean).join('\n')
}

export function rubyOpeningInstructions(memoryPrompt, welcome) {
  if (!memoryPrompt) {
    return `Open with this welcome, word for word, then wait for the renter:\n\n${welcome}`
  }
  return [
    'This renter has talked with you before. Greet them as Ruby, the AI apartment hunter from LeasePath, not a person.',
    'Briefly recap the saved budget, bedrooms, neighborhoods, and last apartments, then ask what they want to do next.',
    'Do not start from zero. Do not ask again for a dollar limit or bedroom size unless they want to change them.',
    memoryPrompt,
  ].join('\n\n')
}
