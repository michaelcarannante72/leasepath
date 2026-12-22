import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { RUBY_SYSTEM_PROMPT, RUBY_TOOL_INSTRUCTIONS } from '../server/rubyPrompt.js'
import { draftInquiry } from '../server/rubyInquiry.js'
import { sanitizePrefs, prefsContainProgram } from '../server/rubyStore.js'
import { handleRubyApi } from '../server/rubyApi.js'
import { createMemoryRubyStore } from '../server/rubyStore.js'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const FORBIDDEN = /\b(guaranteed|approved|eligible|qualify)\b/i

test('new renter-facing Ruby copy avoids forbidden promise words', () => {
  const files = [
    'src/components/HomePage.jsx',
    'src/components/PricingPage.jsx',
    'src/components/RubyWorkspace.jsx',
    'src/components/RubyVideoCall.jsx',
    'src/components/RubyCallNotes.jsx',
    'src/rubyCallUi.js',
    'src/components/RubyIntake.jsx',
    'src/rubyLiveTools.js',
    'src/rubyIntake.js',
    'src/components/ApproveQueue.jsx',
    'src/components/GuidesHubPage.jsx',
    'src/components/ToolsHubPage.jsx',
    'src/rubyProduct.js',
    'server/rubyPrompt.js',
    'server/rubyInquiry.js',
    'server/rubyConfig.js',
  ]
  for (const file of files) {
    const text = read(file).replace(/const FORBIDDEN = .*$/m, '')
    assert.doesNotMatch(text, FORBIDDEN, file)
  }
  assert.doesNotMatch(RUBY_SYSTEM_PROMPT, FORBIDDEN)
  assert.doesNotMatch(RUBY_TOOL_INSTRUCTIONS, FORBIDDEN)
  assert.doesNotMatch(draftInquiry({ listingTitle: 'A unit' }), FORBIDDEN)
})

test('the server stores only dollar limit, bedroom size, and NYC neighborhoods, never a program name', async () => {
  assert.deepEqual(sanitizePrefs({ dollarLimit: '2500', bedrooms: '2', program: 'HASA', voucher: 'CityFHEPS', boroughs: ['Brooklyn'], neighborhoods: 'Park Slope' }), {
    dollarLimit: '2500',
    bedrooms: '2',
    boroughs: ['Brooklyn'],
    neighborhoods: 'Park Slope',
  })
  assert.equal(prefsContainProgram({ program: 'Section 8' }), true)
  const store = createMemoryRubyStore()
  const refused = await handleRubyApi({
    method: 'POST',
    pathname: '/api/ruby/prefs',
    body: { dollarLimit: '2500', bedrooms: '1', program: 'HASA' },
    origin: 'http://localhost:5183',
    requestOrigin: 'http://localhost:5183',
    secret: 'test-secret',
    store,
    ip: 'preview',
  })
  assert.equal(refused.status, 400)
  const saved = await handleRubyApi({
    method: 'POST',
    pathname: '/api/ruby/prefs',
    body: { dollarLimit: '2500', bedrooms: '1' },
    origin: 'http://localhost:5183',
    requestOrigin: 'http://localhost:5183',
    secret: 'test-secret',
    store,
    ip: 'preview',
  })
  assert.equal(saved.status, 200)
  const cookie = (saved.cookies || []).map((item) => item.split(';')[0]).join('; ')
  const listed = await handleRubyApi({
    method: 'GET',
    pathname: '/api/ruby/status',
    cookieHeader: cookie,
    origin: 'http://localhost:5183',
    requestOrigin: 'http://localhost:5183',
    secret: 'test-secret',
    store,
    ip: 'preview',
  })
  assert.equal(listed.json.dollarLimit, '2500')
  assert.equal(listed.json.bedrooms, '1')
  assert.deepEqual(listed.json.boroughs, [])
  assert.equal(listed.json.neighborhoods, '')
  assert.equal(JSON.stringify(listed.json).includes('HASA'), false)
})

test('homepage and nav no longer pitch landlord listing acquisition', () => {
  assert.doesNotMatch(read('src/components/HomePage.jsx'), /List a unit|LandlordPitch|list-unit/)
  assert.doesNotMatch(read('src/navTabs.js'), /list-unit|landlord/i)
  assert.doesNotMatch(read('src/components/SearchPage.jsx'), /LandlordPitch/)
  assert.match(read('src/components/HomePage.jsx'), /Start with Ruby/)
  assert.match(read('src/components/HomePage.jsx'), /Ruby is your live voice & video AI apartment hunter/)
  assert.match(read('src/components/HomePage.jsx'), /minutes of live agent time each month/)
  assert.match(read('src/components/HomePage.jsx'), /Ruby — AI Apartment Hunter · video agent/)
  assert.match(read('src/components/PricingPage.jsx'), /minutes of live agent time each month/)
  assert.match(read('src/components/HomePage.jsx'), /Talk to Ruby live/)
  assert.match(read('src/components/HomePage.jsx'), /One-tap landlord outreach/)
  assert.match(read('src/components/RubyWorkspace.jsx'), /Start live video with Ruby/)
  assert.match(read('src/components/RubyWorkspace.jsx'), /Start 72-hour free trial/)
  assert.match(read('src/components/RubyWorkspace.jsx'), /createNuanceConversation/)
  assert.match(read('src/components/RubyWorkspace.jsx'), /avatar\?\.videoTrack\?\.attach/)
  assert.match(read('src/components/RubyWorkspace.jsx'), /Ruby is an AI video agent, not a human broker/)
  assert.match(read('src/components/RubyWorkspace.jsx'), /Meet Ruby, your AI apartment hunter/)
  assert.match(read('src/components/RubyIntake.jsx'), /What's your monthly rent budget\?/)
  assert.match(read('src/components/RubyIntake.jsx'), /How many bedrooms do you need\?/)
  assert.match(read('src/components/RubyIntake.jsx'), /Which NYC neighborhoods or boroughs are you looking in\?/)
  assert.match(read('src/components/RubyIntake.jsx'), /Yes, I have a housing voucher/)
  assert.match(read('src/components/RubyWorkspace.jsx'), /serverSearchPayload\(\{ dollarLimit, bedrooms, local \}\)/)
  assert.match(read('src/components/RubyWorkspace.jsx'), /Find NYC apartments now/)
  assert.match(read('src/components/RubyWorkspace.jsx'), /Draft landlord message/)
  assert.match(read('src/components/RubyWorkspace.jsx'), /Ruby is looking up NYC apartments/)
  assert.match(read('src/components/RubyCallNotes.jsx'), /Have Ruby draft inquiry/)
  assert.match(read('src/components/RubyCallNotes.jsx'), /Nothing is sent until you tap Approve/)
  assert.doesNotMatch(read('src/components/RubyWorkspace.jsx'), /voucherProgram|hasVoucher|program:/)
  assert.doesNotMatch(read('src/rubyIntake.js'), /serverSearchPayload[\s\S]*voucherProgram/)
  assert.doesNotMatch(read('src/components/PricingPage.jsx'), /voucher|HASA|CityFHEPS|Section 8|FHEPS/i)
  assert.doesNotMatch(read('src/components/ApproveQueue.jsx'), /voucher|HASA|CityFHEPS|Section 8|FHEPS/i)
  assert.match(read('src/components/GuidesHubPage.jsx'), /Save your voucher/)
  assert.match(read('src/components/HomePage.jsx'), /Save your voucher/)
  assert.match(read('src/rubyProduct.js'), /\$19\/month/)
  assert.match(read('src/rubyProduct.js'), /RUBY_MINUTES_PER_MONTH = 30/)
})

test('Spanish renter copy uses vale and trabajador de caso', () => {
  const es = read('src/i18n.js') + read('src/i18nPages.js') + read('src/i18nUi.es.js')
  assert.doesNotMatch(es, /administrador de caso|trabajador social/)
  assert.doesNotMatch(read('src/i18n.js'), /'nav\.plan': 'Mi cupón'/)
  assert.match(read('src/i18n.js'), /'nav\.plan': 'Mi búsqueda'/)
})
