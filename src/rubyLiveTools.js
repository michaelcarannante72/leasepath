export const RUBY_SEARCHING_MESSAGE = 'Ruby is looking up NYC apartments…'
export const RUBY_SEARCH_FAILED = 'Ruby could not finish that apartment search. Try again in a moment.'
export const RUBY_SEARCH_DONE = 'Search finished.'

function digits(value) {
  return String(value || '').replace(/[^\d]/g, '').slice(0, 6)
}

/** Listings the renter can open. Accepts the API `listings` alias or the older `results` field. */
export function listingsFromSearch(data) {
  const rows = Array.isArray(data?.listings)
    ? data.listings
    : Array.isArray(data?.results)
      ? data.results
      : []
  return rows.filter((row) => row && typeof row === 'object' && (!row.live || row.url))
}

export function searchMessageFrom(data, { ok = true } = {}) {
  if (typeof data?.message === 'string' && data.message.trim()) return data.message.trim()
  if (typeof data?.error?.message === 'string' && data.error.message.trim()) return data.error.message.trim()
  if (typeof data?.error === 'string' && data.error.trim() && data.error !== 'search_failed') return data.error.trim()
  if (!ok || data?.ok === false) return RUBY_SEARCH_FAILED
  return RUBY_SEARCH_DONE
}

/** Compact payload for a live voice turn. Top matches only, so Ruby can read them out. */
export function compactVoiceSearch(data) {
  const all = listingsFromSearch(data)
  const listings = all.slice(0, 3).map((row) => ({
    title: String(row.title || 'NYC apartment').slice(0, 80),
    rent: row.rent ?? null,
    bedrooms: row.bedrooms || '',
    neighborhood: row.neighborhood || '',
    borough: row.borough || '',
    url: row.url || '',
  }))
  const summary = searchMessageFrom(data, { ok: data?.ok !== false })
  return {
    ok: data?.ok !== false,
    summary,
    message: summary,
    count: all.length,
    listings,
  }
}

export function prefsFromTool(args = {}, data = {}) {
  const sourceArgs = args && typeof args === 'object' ? args : {}
  const sourceData = data && typeof data === 'object' ? data : {}
  const dollarLimit = digits(sourceData.dollarLimit || sourceData.monthlyBudget || sourceArgs.dollarLimit || sourceArgs.monthlyBudget)
  const bedrooms = String(sourceData.bedrooms || sourceArgs.bedrooms || '').trim()
  const boroughs = Array.isArray(sourceData.boroughs)
    ? sourceData.boroughs
    : Array.isArray(sourceArgs.boroughs)
      ? sourceArgs.boroughs
      : null
  const neighborhoods = sourceData.neighborhoods != null
    ? String(sourceData.neighborhoods)
    : sourceArgs.neighborhoods != null
      ? String(sourceArgs.neighborhoods)
      : null
  return { dollarLimit, bedrooms, boroughs, neighborhoods }
}

export function callNotesSnapshot({
  dollarLimit = '',
  bedrooms = '',
  boroughs = [],
  neighborhoods = '',
  listings = [],
  searched = false,
  message = '',
} = {}) {
  return {
    dollarLimit: digits(dollarLimit),
    bedrooms: String(bedrooms || ''),
    boroughs: Array.isArray(boroughs) ? boroughs.filter(Boolean) : [],
    neighborhoods: String(neighborhoods || '').slice(0, 160),
    listings: Array.isArray(listings) ? listings : [],
    searched: Boolean(searched),
    message: String(message || ''),
  }
}

export function searchPlacesLabel({ boroughs = [], neighborhoods = '' } = {}) {
  const places = [...(Array.isArray(boroughs) ? boroughs : []), String(neighborhoods || '').trim()].filter(Boolean)
  return places.length ? places.join(', ') : 'Anywhere in NYC'
}
