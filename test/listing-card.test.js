import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatListingRent,
  listingHeadline,
  listingMeta,
  listingSqftLabel,
} from '../src/listingCard.js'

test('listing rents use thousands separators', () => {
  assert.equal(formatListingRent(2600), '$2,600/mo')
  assert.equal(formatListingRent('3100'), '$3,100/mo')
  assert.equal(formatListingRent(''), '')
})

test('listing titles split into price plus street, then neighborhood beds and sq ft', () => {
  const listing = {
    rent: 2600,
    address: '312 Myrtle Avenue',
    neighborhood: 'Bushwick',
    bedrooms: '1',
    summary: 'Bright 1BR with 650 sq ft.',
  }
  assert.equal(listingHeadline(listing), '$2,600/mo · 312 Myrtle Avenue')
  assert.equal(listingMeta(listing), 'Bushwick · 1BR · 650 sq ft')
  assert.equal(listingMeta({ ...listing, summary: '', sqft: 650 }), 'Bushwick · 1BR · 650 sq ft')
})

test('missing sq ft and address fall back without empty separators', () => {
  assert.equal(listingHeadline({ rent: 1800, title: 'Studio near the train' }), '$1,800/mo · Studio near the train')
  assert.equal(listingMeta({ borough: 'Queens', bedrooms: 'studio' }), 'Queens · Studio')
  assert.equal(listingSqftLabel({ title: 'No size listed' }), '')
})
