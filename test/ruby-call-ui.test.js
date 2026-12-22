import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  RUBY_CALL_MOBILE_MAX,
  rubyCallHidesChrome,
  rubyCallIsConnectingOrLive,
  rubyCallStatusLabel,
  rubyCallUsesFullscreen,
  rubyListingsPillLabel,
  nextRubySheetSnap,
  rubySheetCollapsesVideo,
} from '../src/rubyCallUi.js'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('mobile connecting or live calls go full-screen and hide site chrome', () => {
  assert.equal(RUBY_CALL_MOBILE_MAX, 1023)
  assert.equal(rubyCallIsConnectingOrLive('connecting'), true)
  assert.equal(rubyCallIsConnectingOrLive('live'), true)
  assert.equal(rubyCallIsConnectingOrLive('idle'), false)
  assert.equal(rubyCallIsConnectingOrLive('ended'), false)
  assert.equal(rubyCallUsesFullscreen({ phase: 'connecting', viewportWidth: 390 }), true)
  assert.equal(rubyCallUsesFullscreen({ phase: 'live', viewportWidth: 390 }), true)
  assert.equal(rubyCallHidesChrome({ phase: 'live', viewportWidth: 390 }), true)
  assert.equal(rubyCallUsesFullscreen({ phase: 'ended', viewportWidth: 390 }), false)
  assert.equal(rubyCallUsesFullscreen({ phase: 'idle', viewportWidth: 390 }), false)
})

test('desktop calls stay in a spacious stage unless full-screen is toggled on', () => {
  assert.equal(rubyCallUsesFullscreen({ phase: 'live', viewportWidth: 1280 }), false)
  assert.equal(rubyCallUsesFullscreen({ phase: 'live', viewportWidth: 1280, desktopFullscreen: true }), true)
  assert.equal(rubyCallHidesChrome({ phase: 'connecting', viewportWidth: 1440, desktopFullscreen: true }), true)
  assert.equal(rubyCallUsesFullscreen({ phase: 'ended', viewportWidth: 1280, desktopFullscreen: true }), false)
})

test('listings pill and call status stay compact', () => {
  assert.equal(rubyListingsPillLabel(0), '')
  assert.equal(rubyListingsPillLabel(1), '1 apartment found · View')
  assert.equal(rubyListingsPillLabel(5), '5 apartments found · View')
  assert.equal(rubyCallStatusLabel('live'), 'Live')
  assert.equal(rubyCallStatusLabel('connecting'), 'Connecting')
})

test('Ruby call UI is a FaceTime-style full-screen overlay with PiP, disclosure, and a listings sheet', () => {
  const call = read('src/components/RubyVideoCall.jsx')
  const workspace = read('src/components/RubyWorkspace.jsx')
  const css = read('src/ruby.css')
  const notes = read('src/components/RubyCallNotes.jsx')

  assert.match(workspace, /RubyVideoCall/)
  assert.match(workspace, /rubyCallUsesFullscreen/)
  assert.match(workspace, /is-ruby-call-fullscreen/)
  assert.match(workspace, /setCallNotes\(callNotesSnapshot\(callRef\.current\)\)/)
  assert.match(workspace, /<RubyCallNotes/)
  assert.match(workspace, /is-after-call/)

  assert.match(call, /fixed inset-0 z-50 h-\[100dvh\] w-screen bg-\[#0B0D12\] overflow-hidden/)
  assert.match(call, /Ruby · AI Apartment Hunter/)
  assert.match(call, /Hide self-view/)
  assert.match(call, /Show self-view/)
  assert.match(call, /End Call/)
  assert.match(call, /RubyListingList/)
  assert.match(read('src/components/RubyListingCard.jsx'), /Draft inquiry/)
  assert.match(read('src/components/RubyListingCard.jsx'), /View listing/)
  assert.match(call, /lp-ruby-listings-pill/)
  assert.match(call, /lp-ruby-sheet/)
  assert.match(call, /createPortal/)
  assert.doesNotMatch(call, /guaranteed|eligible|qualify|\bapproved\b/i)

  assert.match(css, /100dvh/)
  assert.match(css, /env\(safe-area-inset-top\)/)
  assert.match(css, /env\(safe-area-inset-bottom\)/)
  assert.match(css, /scaleX\(-1\)/)
  assert.match(css, /object-fit: cover/)
  assert.match(css, /brightness\(1\.03\)/)
  assert.match(css, /width: 88px/)
  assert.match(css, /height: 120px/)
  assert.match(css, /width: 116px/)
  assert.match(css, /height: 156px/)
  assert.match(css, /#E11D48/)
  assert.match(css, /lp-ruby-sheet.is-peek/)
  assert.match(css, /lp-ruby-sheet.is-half/)
  assert.match(css, /lp-ruby-sheet.is-expanded/)
  assert.match(css, /is-video-pip/)
  assert.equal(nextRubySheetSnap('peek', 1), 'half')
  assert.equal(nextRubySheetSnap('half', 1), 'expanded')
  assert.equal(rubySheetCollapsesVideo('half'), true)
  assert.equal(rubySheetCollapsesVideo('peek'), false)
  assert.match(css, /\.app\.is-ruby-call-fullscreen \.topbar/)
  assert.match(css, /\.app\.is-ruby-call-fullscreen \.dock/)
  assert.match(notes, /Ruby's Call Notes/)
  assert.match(notes, /RubyListingList/)
})
