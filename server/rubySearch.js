import { ALLOWLISTED_LISTING_HOSTS } from './rubyConfig.js'
import { listApproved } from './listings.js'

function bedroomsMatch(listingBeds, wanted) {
  const want = String(wanted || '').toLowerCase()
  if (!want) return true
  const raw = String(listingBeds ?? '').toLowerCase()
  if (want === 'studio') return raw === 'studio' || raw === '0'
  return raw === want || raw === `${want}br` || raw.startsWith(`${want} `)
}

function parseRent(text) {
  const match = String(text || '').replace(/,/g, '').match(/\$?\s*(\d{3,5})(?:\s*\/\s*mo|\s*a month|\s*per month)?/i)
  return match ? Number(match[1]) : null
}

function parseBeds(text) {
  const value = String(text || '').toLowerCase()
  if (/\bstudio\b/.test(value)) return 'studio'
  const match = value.match(/\b([0-4])\s*(?:br|bed|bedroom)/)
  return match ? match[1] : ''
}

export function hostAllowed(urlString) {
  try {
    const host = new URL(urlString).hostname.toLowerCase()
    return ALLOWLISTED_LISTING_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))
  } catch {
    return false
  }
}

export async function searchApartments({ listingsKv, dollarLimit, bedrooms, pastedUrl = '', pastedText = '' }) {
  const limit = Number(String(dollarLimit || '').replace(/[^\d]/g, ''))
  const beds = String(bedrooms || '').trim().toLowerCase()
  if (!limit || !beds) {
    return { ok: false, error: 'need_prefs', message: 'Save a dollar limit and bedroom size first.' }
  }

  const results = []
  if (listingsKv) {
    try {
      const rows = await listApproved(listingsKv)
      for (const row of rows) {
        const rent = Number(row.rent)
        if (!Number.isFinite(rent) || rent > limit) continue
        if (!bedroomsMatch(row.bedrooms ?? row.beds, beds)) continue
        results.push({
          id: row.id,
          title: row.title || row.neighborhood || 'LeasePath listing',
          rent,
          bedrooms: String(row.bedrooms ?? row.beds ?? ''),
          neighborhood: row.neighborhood || '',
          borough: row.borough || '',
          url: row.id ? `https://leasepath.app/#/listing/${row.id}` : '',
          source: 'leasepath',
        })
      }
    } catch {
      /* listing store unavailable */
    }
  }

  if (pastedUrl) {
    if (!hostAllowed(pastedUrl)) {
      return {
        ok: true,
        scraped: false,
        results,
        pasted: {
          accepted: false,
          message: 'LeasePath does not scrape listing sites. Paste the rent and bedroom size, or open the listing yourself and confirm the details.',
        },
      }
    }
    results.push({
      id: 'pasted-url',
      title: 'Allowlisted listing you pasted',
      rent: parseRent(pastedText) || null,
      bedrooms: parseBeds(pastedText) || beds,
      url: pastedUrl,
      source: 'allowlisted',
    })
  }

  if (pastedText) {
    const rent = parseRent(pastedText)
    const pastedBeds = parseBeds(pastedText) || beds
    if (rent && rent <= limit && bedroomsMatch(pastedBeds, beds)) {
      results.push({
        id: 'pasted-text',
        title: 'Listing you pasted',
        rent,
        bedrooms: pastedBeds,
        source: 'pasted',
      })
    } else if (rent && rent > limit) {
      return {
        ok: true,
        scraped: false,
        results,
        pasted: { accepted: false, message: `That pasted rent is over your ${limit} dollar limit.` },
      }
    }
  }

  return {
    ok: true,
    scraped: false,
    dollarLimit: limit,
    bedrooms: beds,
    results: results.slice(0, 12),
    message: results.length ? `Found ${results.length} that fit the dollar limit and bedroom size.` : 'No LeasePath listings fit that dollar limit and bedroom size yet. Paste a listing if you have one.',
  }
}
