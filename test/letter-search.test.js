import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { letterAmountState, linksForLetter, programHasNoChart } from '../src/data/letterSearch.js'
import { letterListingLinks } from '../src/data/voucherSearches.js'

test('a typed limit wins over the letter amount, and junk is not a rent', () => {
  assert.equal(programHasNoChart('HASA'), true)
  assert.equal(programHasNoChart('FHEPS'), true)
  assert.equal(programHasNoChart('CityFHEPS'), false)
  assert.deepEqual(letterAmountState({ letterRent: '2400' }, { rentLimit: '1800' }), {
    raw: '1800',
    amount: 1800,
    invalid: false,
  })
  assert.equal(letterAmountState({ letterRent: '2400' }, {}).amount, 2400)
  assert.equal(letterAmountState({ letterRent: '' }, { rentLimit: '50' }).invalid, true)
  assert.equal(letterAmountState({ letterRent: '' }, { rentLimit: '50' }).amount, null)
  assert.equal(letterAmountState({}, {}).amount, null)
})

test('letter links use the typed amount and never a program chart', () => {
  const bronx = letterListingLinks({ amount: 1800, boroughName: 'Bronx', beds: '1' })
  assert.equal(bronx.craigslist, 'https://newyork.craigslist.org/search/brx/apa?max_price=1800&min_bedrooms=1&max_bedrooms=1')
  assert.equal(bronx.streeteasy, 'https://streeteasy.com/for-rent/bronx/price:-1800%7Cbeds:1')
  assert.equal(bronx.boroughLabel, 'Bronx')

  const city = letterListingLinks({ amount: 2200, boroughName: 'All', beds: 'Any' })
  assert.equal(city.craigslist, 'https://newyork.craigslist.org/search/apa?max_price=2200')
  assert.equal(city.streeteasy, 'https://streeteasy.com/for-rent/nyc/price:-2200')
  assert.equal(city.boroughLabel, 'New York City')

  const fromPlan = linksForLetter({ program: 'HASA', letterRent: '1900' }, {}, { borough: 'Queens', beds: 'Studio' })
  assert.match(fromPlan.links.craigslist, /max_price=1900/)
  assert.match(fromPlan.links.craigslist, /min_bedrooms=0/)
  assert.doesNotMatch(JSON.stringify(fromPlan), /2734|2604|qualify/i)
})

test('search does not send the letter amount anywhere, and HASA is not shown another program chart', () => {
  const empty = readFileSync(new URL('../src/components/SearchEmptyState.jsx', import.meta.url), 'utf8')
  const page = readFileSync(new URL('../src/components/PlanPage.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(empty, /fetch\(|sendBeacon|dataLayer/)
  assert.match(empty, /programHasNoChart/)
  assert.match(empty, /Search at the amount on your letter/)
  assert.doesNotMatch(empty, /may qualify|you qualify/i)
  assert.match(page, /Craigslist and StreetEasy at the amount you typed/)
  assert.doesNotMatch(page, /sample rents/)
})
