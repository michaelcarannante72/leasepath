/** Display helpers for Ruby listing cards. Missing fields are omitted. */

export const LISTING_DISCLAIMER = 'Open each link to confirm the apartment is still available.'

export function formatListingRent(rent) {
  const n = Number(String(rent ?? '').replace(/[^\d.]/g, ''))
  if (!Number.isFinite(n) || n <= 0) return ''
  return `$${Math.round(n).toLocaleString('en-US')}/mo`
}

export function listingStreet(listing = {}) {
  const address = String(listing.address || '').trim()
  if (address) return address
  return String(listing.title || '').trim()
}

export function listingHeadline(listing = {}) {
  return [formatListingRent(listing.rent), listingStreet(listing)].filter(Boolean).join(' · ')
}

export function listingBedsLabel(bedrooms) {
  const raw = String(bedrooms || '').trim().toLowerCase()
  if (!raw) return ''
  if (raw === 'studio' || raw === '0' || /\bstudio\b/.test(raw)) return 'Studio'
  if (/^\d+$/.test(raw)) return `${raw}BR`
  const match = raw.match(/(\d+)/)
  return match ? `${match[1]}BR` : ''
}

export function listingSqftLabel(listing = {}) {
  const direct = Number(listing.sqft ?? listing.sqFt ?? listing.squareFeet)
  if (Number.isFinite(direct) && direct > 0) {
    return `${Math.round(direct).toLocaleString('en-US')} sq ft`
  }
  const text = `${listing.title || ''} ${listing.summary || ''}`
  const match = text.match(/\b(\d{3,4})\s*(?:sq\.?\s*ft|square feet)\b/i)
  return match ? `${Number(match[1]).toLocaleString('en-US')} sq ft` : ''
}

export function listingMeta(listing = {}) {
  const place = String(listing.neighborhood || listing.borough || '').trim()
  return [place, listingBedsLabel(listing.bedrooms), listingSqftLabel(listing)].filter(Boolean).join(' · ')
}
