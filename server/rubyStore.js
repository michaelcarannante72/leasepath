const PROGRAM_KEYS = /program|hasa|cityfheps|section\s*8|fheps|voucher/i
const PROGRAM_WORDS = /\b(hasa|cityfheps|city\s*fheps|section\s*8|fheps|housing\s+voucher|voucher)\b/gi

export const RUBY_BOROUGHS = ['Manhattan', 'Brooklyn', 'Queens', 'Bronx', 'Staten Island']

export function emptyRubyState() {
  return {
    dollarLimit: '',
    bedrooms: '',
    boroughs: [],
    neighborhoods: '',
    subscriptionStatus: 'none',
    stripeCustomerId: '',
    stripeSubscriptionId: '',
    periodStart: '',
    secondsUsed: 0,
    bonusSeconds: 0,
    creditedTopups: [],
    activeSession: null,
    inquiries: [],
    sessions: [],
    calls: [],
    memorySummary: '',
    lastListings: [],
    summaryEmailClaims: [],
  }
}

export function sanitizeBoroughs(input) {
  const list = Array.isArray(input) ? input : []
  return [...new Set(list.map((name) => String(name || '').trim()).filter((name) => RUBY_BOROUGHS.includes(name)))]
}

export function sanitizeNeighborhoods(input) {
  return String(input || '')
    .replace(PROGRAM_WORDS, ' ')
    .replace(/[^\w\s,.'/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160)
}

export function sanitizePrefs(input) {
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {}
  const dollarLimit = String(source.dollarLimit || source.monthlyBudget || '').replace(/[^\d]/g, '').slice(0, 6)
  const bedroomsRaw = String(source.bedrooms || '').trim().toLowerCase()
  const bedrooms = /^(studio|[0-4])$/.test(bedroomsRaw) ? bedroomsRaw : ''
  return {
    dollarLimit,
    bedrooms,
    boroughs: sanitizeBoroughs(source.boroughs),
    neighborhoods: sanitizeNeighborhoods(source.neighborhoods),
  }
}

export function prefsContainProgram(input) {
  if (!input || typeof input !== 'object') return false
  return Object.keys(input).some((key) => {
    if (String(key).toLowerCase() === 'mentionvoucher') return false
    return PROGRAM_KEYS.test(key)
  })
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
  const bonus = Math.max(0, Number(current.bonusSeconds) || 0)
  return Math.max(0, cap + bonus - (Number(current.secondsUsed) || 0))
}

export function remainingMinuteBreakdown(state, cap, now = new Date()) {
  const current = withFreshPeriod(state, now)
  const remaining = remainingSeconds(current, cap, now)
  const bonus = Math.max(0, Number(current.bonusSeconds) || 0)
  const unusedBonus = Math.min(bonus, remaining)
  return {
    remainingSeconds: remaining,
    bonusSeconds: unusedBonus,
    baseSeconds: Math.max(0, remaining - unusedBonus),
  }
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
      state.boroughs = clean.boroughs
      state.neighborhoods = clean.neighborhoods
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
      const bonus = Math.max(0, Number(state.bonusSeconds) || 0)
      state.secondsUsed = Math.min(cap + bonus, (Number(state.secondsUsed) || 0) + add)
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
    async saveSession(id, session) {
      const state = read(id)
      const sessions = Array.isArray(state.sessions) ? state.sessions : []
      const existing = sessions.findIndex((row) => row.id && session?.id && row.id === session.id)
      if (existing >= 0) {
        sessions[existing] = { ...sessions[existing], ...session }
        state.sessions = sessions
      } else {
        state.sessions = [session, ...sessions].slice(0, 40)
      }
      if (session?.summary) state.memorySummary = String(session.summary).slice(0, 900)
      if (Array.isArray(session?.listings)) state.lastListings = session.listings.slice(0, 12)
      return write(id, state)
    },
    async updateSession(id, sessionId, patch) {
      const state = read(id)
      state.sessions = (state.sessions || []).map((row) => (row.id === sessionId ? { ...row, ...patch } : row))
      return write(id, state)
    },
    async claimSummaryEmail(id, sessionId) {
      const state = read(id)
      const claimed = Array.isArray(state.summaryEmailClaims) ? state.summaryEmailClaims : []
      if (sessionId && claimed.includes(sessionId)) {
        const session = (state.sessions || []).find((row) => row.id === sessionId) || null
        return { already: true, session, state }
      }
      if (sessionId) state.summaryEmailClaims = [sessionId, ...claimed].slice(0, 80)
      const next = write(id, state)
      const session = (next.sessions || []).find((row) => row.id === sessionId) || null
      return { already: false, session, state: next }
    },
    async saveMemory(id, memory) {
      const state = read(id)
      if (memory?.summary) state.memorySummary = String(memory.summary).slice(0, 900)
      if (Array.isArray(memory?.listings)) state.lastListings = memory.listings.slice(0, 12)
      return write(id, state)
    },
    async creditTopup(id, { sessionId, seconds }) {
      const state = read(id)
      const credited = Array.isArray(state.creditedTopups) ? state.creditedTopups : []
      if (sessionId && credited.includes(sessionId)) {
        return { already: true, state }
      }
      state.bonusSeconds = Math.max(0, Number(state.bonusSeconds) || 0) + Math.max(0, Math.floor(Number(seconds) || 0))
      if (sessionId) state.creditedTopups = [sessionId, ...credited].slice(0, 80)
      return { already: false, state: write(id, state) }
    },
    async queueCall(id, call) {
      const state = read(id)
      state.calls = [call, ...(state.calls || [])].slice(0, 40)
      return write(id, state)
    },
    async updateCall(id, callId, patch) {
      const state = read(id)
      state.calls = (state.calls || []).map((row) => (row.id === callId ? { ...row, ...patch } : row))
      return write(id, state)
    },
    async claimCall(id, callId) {
      const state = read(id)
      const row = (state.calls || []).find((item) => item.id === callId)
      if (!row) return { ok: false, error: 'missing' }
      if (row.status === 'calling' || row.status === 'completed' || row.status === 'simulated' || row.status === 'failed' || row.status === 'placing') {
        return { ok: true, already: true, call: row, state }
      }
      if (row.status !== 'pending') return { ok: false, error: 'not_pending', call: row }
      row.status = 'placing'
      row.approveTaps = (row.approveTaps || 0) + 1
      write(id, state)
      return { ok: true, already: false, call: row, state: read(id) }
    },
  }
}
