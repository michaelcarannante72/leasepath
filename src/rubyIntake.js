import { readJson, writeItem } from './storage.js'

export const RUBY_LOCAL_SEARCH_KEY = 'leasepath.ruby.localSearch'

export const RUBY_BOROUGHS = ['Manhattan', 'Brooklyn', 'Queens', 'Bronx', 'Staten Island']

export const RUBY_VOUCHER_TYPES = ['HASA', 'CityFHEPS', 'Section 8', 'Other']

export function emptyLocalSearch() {
  return {
    boroughs: [],
    neighborhoods: '',
    hasVoucher: false,
    voucherProgram: '',
  }
}

export function readLocalSearch(storage) {
  const raw = storage
    ? (() => {
        try {
          return JSON.parse(storage.getItem(RUBY_LOCAL_SEARCH_KEY) || 'null')
        } catch {
          return null
        }
      })()
    : readJson(RUBY_LOCAL_SEARCH_KEY, null)
  const base = emptyLocalSearch()
  if (!raw || typeof raw !== 'object') return base
  const boroughs = Array.isArray(raw.boroughs)
    ? raw.boroughs.filter((name) => RUBY_BOROUGHS.includes(name))
    : []
  const voucherProgram = RUBY_VOUCHER_TYPES.includes(raw.voucherProgram) ? raw.voucherProgram : ''
  return {
    boroughs,
    neighborhoods: String(raw.neighborhoods || '').slice(0, 160),
    hasVoucher: raw.hasVoucher === true,
    voucherProgram: raw.hasVoucher === true ? voucherProgram : '',
  }
}

export function writeLocalSearch(next, storage) {
  const clean = readLocalSearch({
    getItem: () => JSON.stringify(next || {}),
  })
  const payload = JSON.stringify(clean)
  if (storage) {
    try {
      storage.setItem(RUBY_LOCAL_SEARCH_KEY, payload)
      return true
    } catch {
      return false
    }
  }
  return writeItem(RUBY_LOCAL_SEARCH_KEY, payload)
}

export function bedroomChoice(value) {
  const raw = String(value || '').trim().toLowerCase()
  if (raw === 'studio' || raw === '0') return 'studio'
  if (raw === '1' || raw === '2') return raw
  if (raw === '3' || raw === '4' || raw === '3+') return '3'
  return '1'
}

export function bedroomLabel(value) {
  const choice = bedroomChoice(value)
  if (choice === 'studio') return 'Studio'
  if (choice === '3') return '3BR+'
  return `${choice}BR`
}

/** Fields the browser may send to LeasePath. Voucher answers stay on this device. */
export function serverSearchPayload({ dollarLimit, bedrooms, local } = {}) {
  const saved = local && typeof local === 'object' ? local : emptyLocalSearch()
  return {
    dollarLimit: String(dollarLimit || '').replace(/[^\d]/g, '').slice(0, 6),
    monthlyBudget: String(dollarLimit || '').replace(/[^\d]/g, '').slice(0, 6),
    bedrooms: bedroomChoice(bedrooms),
    boroughs: Array.isArray(saved.boroughs) ? saved.boroughs.filter((name) => RUBY_BOROUGHS.includes(name)) : [],
    neighborhoods: String(saved.neighborhoods || '').slice(0, 160),
  }
}

export function listingEmail(contact) {
  const match = String(contact || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)
  return match ? match[0] : ''
}
