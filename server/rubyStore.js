const PROGRAM_KEYS = /program|hasa|cityfheps|section\s*8|fheps|voucherType|voucher_program/i

export function emptyRubyState() {
  return {
    dollarLimit: '',
    bedrooms: '',
    subscriptionStatus: 'none',
    stripeCustomerId: '',
    stripeSubscriptionId: '',
    periodStart: '',
    secondsUsed: 0,
    activeSession: null,
    inquiries: [],
  }
}

export function sanitizePrefs(input) {
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {}
  const dollarLimit = String(source.dollarLimit || '').replace(/[^\d]/g, '').slice(0, 6)
  const bedroomsRaw = String(source.bedrooms || '').trim().toLowerCase()
  const bedrooms = /^(studio|[0-4])$/.test(bedroomsRaw) ? bedroomsRaw : ''
  return { dollarLimit, bedrooms }
}

export function prefsContainProgram(input) {
  if (!input || typeof input !== 'object') return false
  return Object.keys(input).some((key) => PROGRAM_KEYS.test(key))
}

function monthKey(now = new Date()) {
  return now.toISOString().slice(0, 7)
}

export function withFreshPeriod(state, now = new Date()) {
  const current = { ...emptyRubyState(), ...state }
  const key = monthKey(now)
  if (current.periodStart !== key) {
    current.periodStart = key
    current.secondsUsed = 0
    current.activeSession = null
  }
  return current
}

export function remainingSeconds(state, cap, now = new Date()) {
  const current = withFreshPeriod(state, now)
  return Math.max(0, cap - (Number(current.secondsUsed) || 0))
}

export function createMemoryRubyStore() {
  const books = new Map()
  const read = (id) => {
    if (!books.has(id)) books.set(id, emptyRubyState())
    return structuredClone(books.get(id))
  }
  const write = (id, state) => {
    books.set(id, structuredClone(state))
    return read(id)
  }
  return {
    async read(id) {
      return read(id)
    },
    async savePrefs(id, prefs) {
      const state = read(id)
      const clean = sanitizePrefs(prefs)
      state.dollarLimit = clean.dollarLimit
      state.bedrooms = clean.bedrooms
      return write(id, state)
    },
    async setSubscription(id, patch) {
      const state = { ...read(id), ...patch }
      return write(id, state)
    },
    async startSession(id, session) {
      const state = read(id)
      state.activeSession = session
      return write(id, state)
    },
    async addUsage(id, seconds, cap, now = new Date()) {
      const state = withFreshPeriod(read(id), now)
      const add = Math.max(0, Math.floor(Number(seconds) || 0))
      state.secondsUsed = Math.min(cap, (Number(state.secondsUsed) || 0) + add)
      state.activeSession = null
      return write(id, state)
    },
    async resetPeriod(id, now = new Date()) {
      const state = read(id)
      state.periodStart = monthKey(now)
      state.secondsUsed = 0
      state.activeSession = null
      return write(id, state)
    },
    async queueInquiry(id, inquiry) {
      const state = read(id)
      state.inquiries = [inquiry, ...(state.inquiries || [])].slice(0, 40)
      return write(id, state)
    },
    async updateInquiry(id, inquiryId, patch) {
      const state = read(id)
      state.inquiries = (state.inquiries || []).map((row) => (row.id === inquiryId ? { ...row, ...patch } : row))
      return write(id, state)
    },
    async claimInquiry(id, inquiryId) {
      const state = read(id)
      const row = (state.inquiries || []).find((item) => item.id === inquiryId)
      if (!row) return { ok: false, error: 'missing' }
      if (row.status === 'sent' || row.status === 'held' || row.status === 'sending') {
        return { ok: true, already: true, inquiry: row, state }
      }
      if (row.status !== 'queued') return { ok: false, error: 'not_queued', inquiry: row }
      row.status = 'sending'
      row.approveTaps = (row.approveTaps || 0) + 1
      write(id, state)
      return { ok: true, already: false, inquiry: row, state: read(id) }
    },
  }
}
