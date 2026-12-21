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
    state.secondsUsed = Math.min(cap, (Number(state.secondsUsed) || 0) + add)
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
  }
}
