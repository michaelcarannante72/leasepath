import assert from 'node:assert/strict'
import test from 'node:test'
import { bedroomChoice, bedroomLabel, emptyLocalSearch, readLocalSearch, serverSearchPayload, writeLocalSearch } from '../src/rubyIntake.js'
import { readFileSync } from 'node:fs'

test('Ruby local search keeps voucher answers on the device and never invents a server field', () => {
  const store = new Map()
  const storage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
  }
  assert.deepEqual(readLocalSearch(storage), emptyLocalSearch())
  writeLocalSearch({
    boroughs: ['Brooklyn', 'Narnia'],
    neighborhoods: 'Park Slope',
    hasVoucher: true,
    voucherProgram: 'CityFHEPS',
  }, storage)
  assert.deepEqual(readLocalSearch(storage), {
    boroughs: ['Brooklyn'],
    neighborhoods: 'Park Slope',
    hasVoucher: true,
    voucherProgram: 'CityFHEPS',
  })
  writeLocalSearch({ hasVoucher: false, voucherProgram: 'HASA', boroughs: ['Queens'] }, storage)
  assert.equal(readLocalSearch(storage).hasVoucher, false)
  assert.equal(readLocalSearch(storage).voucherProgram, '')
  assert.deepEqual(serverSearchPayload({
    dollarLimit: '2500',
    bedrooms: '1',
    local: readLocalSearch(storage),
  }), {
    dollarLimit: '2500',
    monthlyBudget: '2500',
    bedrooms: '1',
    boroughs: ['Queens'],
    neighborhoods: '',
  })
})

test('bedroom choices stay within the existing studio-to-4 server model', () => {
  assert.equal(bedroomChoice('studio'), 'studio')
  assert.equal(bedroomChoice('2'), '2')
  assert.equal(bedroomChoice('3+'), '3')
  assert.equal(bedroomLabel('4'), '3BR+')
  const workspace = readFileSync(new URL('../src/components/RubyWorkspace.jsx', import.meta.url), 'utf8')
  assert.match(workspace, /serverSearchPayload\(\{ dollarLimit, bedrooms, local \}\)/)
  assert.doesNotMatch(workspace, /voucherProgram|hasVoucher/)
})
