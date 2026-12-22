import { DurableObject } from 'cloudflare:workers'
import { emptyRubyState, sanitizePrefs, withFreshPeriod } from '../server/rubyStore.js'

export class RubyBook extends DurableObject {
  async read() {
    return (await this.ctx.storage.get('state')) || emptyRubyState()
  }

  async write(state) {
    await this.ctx.storage.put('state', state)
    return state
  }

  async savePrefs(prefs) {
    const state = await this.read()
    const clean = sanitizePrefs(prefs)
    state.dollarLimit = clean.dollarLimit
    state.bedrooms = clean.bedrooms
    state.boroughs = clean.boroughs
    state.neighborhoods = clean.neighborhoods
    return this.write(state)
  }

  async setSubscription(patch) {
    const state = { ...(await this.read()), ...patch }
    return this.write(state)
  }

  async startSession(session) {
    const state = await this.read()
    state.activeSession = session
    return this.write(state)
  }

  async addUsage(seconds, cap, nowIso) {
    const state = withFreshPeriod(await this.read(), nowIso ? new Date(nowIso) : new Date())
    const add = Math.max(0, Math.floor(Number(seconds) || 0))
    const bonus = Math.max(0, Number(state.bonusSeconds) || 0)
    state.secondsUsed = Math.min(cap + bonus, (Number(state.secondsUsed) || 0) + add)
    state.activeSession = null
    return this.write(state)
  }

  async resetPeriod(nowIso) {
    const state = await this.read()
    const now = nowIso ? new Date(nowIso) : new Date()
    state.periodStart = now.toISOString().slice(0, 7)
    state.secondsUsed = 0
    state.activeSession = null
    return this.write(state)
  }

  async queueInquiry(inquiry) {
    const state = await this.read()
    state.inquiries = [inquiry, ...(state.inquiries || [])].slice(0, 40)
    return this.write(state)
  }

  async updateInquiry(inquiryId, patch) {
    const state = await this.read()
    state.inquiries = (state.inquiries || []).map((row) => (row.id === inquiryId ? { ...row, ...patch } : row))
    return this.write(state)
  }

  async claimInquiry(inquiryId) {
    const state = await this.read()
    const row = (state.inquiries || []).find((item) => item.id === inquiryId)
    if (!row) return { ok: false, error: 'missing' }
    if (row.status === 'sent' || row.status === 'held' || row.status === 'sending') {
      return { ok: true, already: true, inquiry: row, state }
    }
    if (row.status !== 'queued') return { ok: false, error: 'not_queued', inquiry: row }
    row.status = 'sending'
    row.approveTaps = (row.approveTaps || 0) + 1
    await this.write(state)
    return { ok: true, already: false, inquiry: row, state }
  }

  async saveSession(session) {
    const state = await this.read()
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
    return this.write(state)
  }

  async updateSession(sessionId, patch) {
    const state = await this.read()
    state.sessions = (state.sessions || []).map((row) => (row.id === sessionId ? { ...row, ...patch } : row))
    return this.write(state)
  }

  async claimSummaryEmail(sessionId) {
    const state = await this.read()
    const id = String(sessionId || '')
    const claimed = Array.isArray(state.summaryEmailClaims) ? state.summaryEmailClaims : []
    if (id && claimed.includes(id)) {
      const session = (state.sessions || []).find((row) => row.id === id) || null
      return { already: true, session, state }
    }
    if (id) state.summaryEmailClaims = [id, ...claimed].slice(0, 80)
    await this.write(state)
    const session = (state.sessions || []).find((row) => row.id === id) || null
    return { already: false, session, state }
  }

  async saveMemory(memory) {
    const state = await this.read()
    if (memory?.summary) state.memorySummary = String(memory.summary).slice(0, 900)
    if (Array.isArray(memory?.listings)) state.lastListings = memory.listings.slice(0, 12)
    return this.write(state)
  }

  async creditTopup({ sessionId, seconds }) {
    const state = await this.read()
    const credited = Array.isArray(state.creditedTopups) ? state.creditedTopups : []
    if (sessionId && credited.includes(sessionId)) {
      return { already: true, state }
    }
    state.bonusSeconds = Math.max(0, Number(state.bonusSeconds) || 0) + Math.max(0, Math.floor(Number(seconds) || 0))
    if (sessionId) state.creditedTopups = [sessionId, ...credited].slice(0, 80)
    await this.write(state)
    return { already: false, state }
  }

  async queueCall(call) {
    const state = await this.read()
    state.calls = [call, ...(state.calls || [])].slice(0, 40)
    return this.write(state)
  }

  async updateCall(callId, patch) {
    const state = await this.read()
    state.calls = (state.calls || []).map((row) => (row.id === callId ? { ...row, ...patch } : row))
    return this.write(state)
  }

  async claimCall(callId) {
    const state = await this.read()
    const row = (state.calls || []).find((item) => item.id === callId)
    if (!row) return { ok: false, error: 'missing' }
    if (row.status === 'calling' || row.status === 'completed' || row.status === 'simulated' || row.status === 'failed' || row.status === 'placing') {
      return { ok: true, already: true, call: row, state }
    }
    if (row.status !== 'pending') return { ok: false, error: 'not_pending', call: row }
    row.status = 'placing'
    row.approveTaps = (row.approveTaps || 0) + 1
    await this.write(state)
    return { ok: true, already: false, call: row, state }
  }
}

export function durableRubyStore(namespace) {
  const book = (id) => namespace.getByName(id)
  return {
    read(id) {
      return book(id).read()
    },
    savePrefs(id, prefs) {
      return book(id).savePrefs(prefs)
    },
    setSubscription(id, patch) {
      return book(id).setSubscription(patch)
    },
    startSession(id, session) {
      return book(id).startSession(session)
    },
    addUsage(id, seconds, cap, now) {
      return book(id).addUsage(seconds, cap, now ? new Date(now).toISOString() : '')
    },
    resetPeriod(id, now) {
      return book(id).resetPeriod(now ? new Date(now).toISOString() : '')
    },
    queueInquiry(id, inquiry) {
      return book(id).queueInquiry(inquiry)
    },
    updateInquiry(id, inquiryId, patch) {
      return book(id).updateInquiry(inquiryId, patch)
    },
    claimInquiry(id, inquiryId) {
      return book(id).claimInquiry(inquiryId)
    },
    saveSession(id, session) {
      return book(id).saveSession(session)
    },
    updateSession(id, sessionId, patch) {
      return book(id).updateSession(sessionId, patch)
    },
    claimSummaryEmail(id, sessionId) {
      return book(id).claimSummaryEmail(sessionId)
    },
    saveMemory(id, memory) {
      return book(id).saveMemory(memory)
    },
    creditTopup(id, payload) {
      return book(id).creditTopup(payload)
    },
    queueCall(id, call) {
      return book(id).queueCall(call)
    },
    updateCall(id, callId, patch) {
      return book(id).updateCall(callId, patch)
    },
    claimCall(id, callId) {
      return book(id).claimCall(callId)
    },
  }
}
