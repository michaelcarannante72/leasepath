import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  RUBY_SEARCHING_MESSAGE,
  callNotesSnapshot,
  compactVoiceSearch,
  listingsFromSearch,
  prefsFromTool,
  searchMessageFrom,
  searchPlacesLabel,
} from '../src/rubyLiveTools.js'

const workspace = readFileSync(new URL('../src/components/RubyWorkspace.jsx', import.meta.url), 'utf8')
const notes = readFileSync(new URL('../src/components/RubyCallNotes.jsx', import.meta.url), 'utf8')
const intake = readFileSync(new URL('../src/components/RubyIntake.jsx', import.meta.url), 'utf8')

const liveListing = {
  id: 'live-1',
  title: 'Sunny 1BR in Park Slope',
  neighborhood: 'Park Slope',
  borough: 'Brooklyn',
  rent: 3100,
  bedrooms: '1',
  url: 'https://streeteasy.com/rental/123',
  source: 'streeteasy.com',
  live: true,
  label: 'Live web search result',
}

test('search tool results become the on-screen listing list and a short voice summary', () => {
  const data = {
    ok: true,
    message: 'Found 2 live NYC listings. Open each link to confirm the apartment is still available.',
    listings: [
      liveListing,
      { title: 'Broken live card', live: true },
      { title: 'LeasePath listing', rent: 2500, bedrooms: '1', neighborhood: 'Astoria', source: 'leasepath', live: false },
    ],
  }
  const shown = listingsFromSearch(data)
  assert.equal(shown.length, 2)
  assert.equal(shown[0].title, liveListing.title)
  assert.equal(shown[1].title, 'LeasePath listing')
  const voice = compactVoiceSearch(data)
  assert.equal(voice.ok, true)
  assert.equal(voice.count, 2)
  assert.equal(voice.listings.length, 2)
  assert.equal(voice.listings[0].url, liveListing.url)
  assert.equal(Object.keys(voice.listings[0]).sort().join(','), 'bedrooms,borough,neighborhood,rent,title,url')
  assert.match(voice.summary, /Found 2 live NYC listings/)
  assert.equal(searchMessageFrom({ message: '' }, { ok: false }), 'Ruby could not finish that apartment search. Try again in a moment.')
})

test('saved search prefs sync dollar limit, bedrooms, and boroughs without a program name', () => {
  const patch = prefsFromTool(
    { dollarLimit: 3400, bedrooms: '2', boroughs: ['Brooklyn', 'Queens'], neighborhoods: 'Park Slope' },
    { ok: true, dollarLimit: '3400', bedrooms: '2', boroughs: ['Brooklyn', 'Queens'], neighborhoods: 'Park Slope' },
  )
  assert.deepEqual(patch, {
    dollarLimit: '3400',
    bedrooms: '2',
    boroughs: ['Brooklyn', 'Queens'],
    neighborhoods: 'Park Slope',
  })
  assert.equal(JSON.stringify(patch).includes('CityFHEPS'), false)
  assert.equal(searchPlacesLabel(patch), 'Brooklyn, Queens, Park Slope')
})

test('call notes keep the hunt after the video call ends', () => {
  const empty = callNotesSnapshot({ dollarLimit: '2800', bedrooms: 'studio', searched: false, listings: [] })
  assert.equal(empty.searched, false)
  assert.equal(empty.listings.length, 0)
  assert.equal(searchPlacesLabel(empty), 'Anywhere in NYC')
  const found = callNotesSnapshot({
    dollarLimit: '$3,100',
    bedrooms: '1',
    boroughs: ['Brooklyn'],
    neighborhoods: 'Park Slope',
    listings: [liveListing],
    searched: true,
    message: RUBY_SEARCHING_MESSAGE,
  })
  assert.equal(found.dollarLimit, '3100')
  assert.equal(found.listings[0].url, liveListing.url)
})

test('RubyWorkspace paints live tool results, prefs, and the Approve queue during a call', () => {
  assert.match(workspace, /name === 'search_apartments'/)
  assert.match(workspace, /setSearching\(true\)/)
  assert.match(workspace, /RUBY_SEARCHING_MESSAGE/)
  assert.match(workspace, /listingsFromSearch\(data\)/)
  assert.match(workspace, /setListings\(next\)/)
  assert.match(workspace, /setSearchMessage\(message\)/)
  assert.match(workspace, /compactVoiceSearch/)
  assert.match(workspace, /name === 'save_search_prefs'/)
  assert.match(workspace, /applyPrefs\(args\)/)
  assert.match(workspace, /if \(data\?\.ok\) applyPrefs\(args, data\)/)
  assert.match(workspace, /name === 'queue_inquiry'/)
  assert.match(workspace, /leasepath:inquiries/)
  assert.match(workspace, /setCallNotes\(callNotesSnapshot\(callRef\.current\)\)/)
  assert.match(workspace, /<RubyCallNotes/)
  assert.match(workspace, /RubyVideoCall/)
  assert.match(workspace, /rubyCallUsesFullscreen/)
  assert.match(workspace, /RubyListingList/)
  assert.match(readFileSync(new URL('../src/components/RubyListingCard.jsx', import.meta.url), 'utf8'), /View listing/)
  assert.match(readFileSync(new URL('../src/components/RubyListingCard.jsx', import.meta.url), 'utf8'), /Draft inquiry/)
  assert.doesNotMatch(workspace, /voucherProgram|hasVoucher/)
  assert.match(notes, /Ruby's Call Notes/)
  assert.match(notes, /What Ruby searched/)
  assert.match(notes, /Apartments Ruby found/)
  assert.match(notes, /RubyListingList/)
  assert.match(readFileSync(new URL('../src/components/RubyListingCard.jsx', import.meta.url), 'utf8'), /target="_blank" rel="noopener noreferrer"/)
  assert.match(readFileSync(new URL('../src/components/RubyListingCard.jsx', import.meta.url), 'utf8'), /Draft inquiry/)
  assert.match(notes, /Drafts waiting in Approve/)
  assert.match(notes, /Find NYC apartments now/)
  assert.match(notes, /onDraft=\{onDraft\}/)
  assert.match(intake, /boroughs, neighborhoods/)
})
