// The renter's own monthly amount. Used only to build a Craigslist or StreetEasy link in the browser.
// It is not a HASA, FHEPS, CityFHEPS, or Section 8 payment standard, and it is not sent to LeasePath.

import { letterListingLinks } from './voucherSearches.js'

export const MIN_LETTER_RENT = 100
export const MAX_LETTER_RENT = 20000

/** Programs that have no verified dollar chart in LeasePath. */
export function programHasNoChart(program) {
  return program === 'HASA' || program === 'FHEPS'
}

function digits(value) {
  return String(value ?? '').replace(/\D/g, '')
}

/** A whole-dollar amount in range, or null. */
export function parseLetterAmount(value) {
  const raw = digits(value)
  if (!raw) return null
  const amount = Number(raw)
  if (!Number.isInteger(amount) || amount < MIN_LETTER_RENT || amount > MAX_LETTER_RENT) return null
  return amount
}

/**
 * Prefer the device-only typed limit. Fall back to the monthly amount on the letter.
 * `invalid` means they typed something that is not a usable monthly rent.
 */
export function letterAmountState(plan, checks) {
  const typed = digits(checks?.rentLimit)
  const raw = typed || digits(plan?.letterRent)
  const amount = parseLetterAmount(raw)
  return { raw, amount, invalid: raw !== '' && amount === null }
}

export function linksForLetter(plan, checks, filters = {}) {
  const state = letterAmountState(plan, checks)
  if (state.amount === null) return { ...state, links: null }
  return {
    ...state,
    links: letterListingLinks({
      amount: state.amount,
      boroughName: filters.borough,
      beds: filters.beds,
    }),
  }
}
