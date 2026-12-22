import { useEffect, useState } from 'react'
import { tx } from '../i18nAuto.js'
import { rubyFetch } from '../rubyProduct.js'
import { ApproveQueue } from './ApproveQueue.jsx'
import { AskRubyCall } from './AskRubyCall.jsx'

function formatWhen(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

export function RubyHub({ canTalk, onCallRuby, onDraft, draftingId = '' }) {
  const [sessions, setSessions] = useState([])
  const [calls, setCalls] = useState([])
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const [sessionRes, callRes] = await Promise.all([
          rubyFetch('/api/ruby/sessions'),
          rubyFetch('/api/ruby/calls'),
        ])
        if (cancelled) return
        if (sessionRes.response.status !== 401) setSessions(Array.isArray(sessionRes.data.sessions) ? sessionRes.data.sessions : [])
        if (callRes.response.status !== 401) setCalls(Array.isArray(callRes.data.calls) ? callRes.data.calls : [])
      } catch {
        if (!cancelled) setError(tx('Ruby Hub could not load.'))
      }
    }
    load()
    const reload = () => { load() }
    window.addEventListener('leasepath:calls', reload)
    window.addEventListener('leasepath:sessions', reload)
    window.addEventListener('leasepath:inquiries', reload)
    return () => {
      cancelled = true
      window.removeEventListener('leasepath:calls', reload)
      window.removeEventListener('leasepath:sessions', reload)
      window.removeEventListener('leasepath:inquiries', reload)
    }
  }, [])

  const decide = async (id, action) => {
    if (busyId) return
    setBusyId(id)
    setError('')
    try {
      const { data } = await rubyFetch(`/api/ruby/calls/${id}/${action}`, {
        method: 'POST',
        body: JSON.stringify(action === 'approve' ? { approve: true } : {}),
      })
      if (data.call) setCalls((rows) => rows.map((row) => (row.id === id ? data.call : row)))
      else setError(data.message || tx('That tap could not be saved.'))
    } catch {
      setError(tx('That tap could not be saved.'))
    } finally {
      setBusyId('')
    }
  }

  const pending = calls.filter((row) => row.status === 'pending')
  const logged = calls.filter((row) => row.status !== 'pending')

  return (
    <section className="lp-ruby-hub" aria-labelledby="ruby-hub-title">
      <p className="lp-ruby-card-label">{tx('Ruby Hub')}</p>
      <h2 id="ruby-hub-title">{tx('Your history with Ruby')}</h2>
      <p className="lp-fine">{tx('Ruby is an AI apartment hunter. Open each listing and confirm it yourself. Landlord calls wait here until you tap Approve.')}</p>
      <div className="lp-hero-actions">
        <button type="button" className="lp-btn lp-btn-ruby" onClick={onCallRuby} disabled={!canTalk}>
          {tx(sessions.length ? 'Call Ruby Back' : 'Call Ruby')}
        </button>
        <a className="lp-btn" href="#/ruby">{tx('Back to live video')}</a>
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}

      <div className="lp-ruby-call-notes-block">
        <h3>{tx('Past sessions and call notes')}</h3>
        {sessions.length === 0 ? <p className="lp-fine">{tx('No saved Ruby calls yet. Start a live video call and the notes will land here.')}</p> : null}
        <ul className="lp-ruby-hub-list">
          {sessions.map((session) => (
            <li key={session.id} className="lp-ruby-listing-card">
              <strong>{formatWhen(session.endedAt || session.startedAt)}</strong>
              <p className="lp-fine">
                {session.dollarLimit ? `$${session.dollarLimit}/mo` : tx('Budget not set')}
                {session.bedrooms ? ` · ${session.bedrooms === 'studio' ? tx('Studio') : `${session.bedrooms}BR`}` : ''}
              </p>
              {session.message ? <p>{session.message}</p> : null}
              {(session.listings || []).length ? (
                <ul className="lp-ruby-listing-list">
                  {session.listings.map((listing) => {
                    const key = listing.id || listing.url || listing.title
                    return (
                      <li key={key} className="lp-ruby-listing-card">
                        <strong>{listing.title}</strong>
                        <p>{[listing.neighborhood, listing.borough].filter(Boolean).join(' · ')}</p>
                        {listing.url ? (
                          <p><a href={listing.url} target="_blank" rel="noopener noreferrer">{tx('Open listing / Apply')}</a></p>
                        ) : null}
                        <button
                          type="button"
                          className="lp-btn lp-btn-ruby"
                          disabled={draftingId === key || !listing.url}
                          onClick={() => onDraft?.(listing)}
                        >
                          {tx('Draft Inquiry')}
                        </button>
                        <AskRubyCall listing={listing} />
                      </li>
                    )
                  })}
                </ul>
              ) : <p className="lp-fine">{tx('Ruby did not return apartments on this call.')}</p>}
            </li>
          ))}
        </ul>
      </div>

      <div className="lp-ruby-call-notes-block">
        <h3>{tx('Outbound landlord calls')}</h3>
        <p className="lp-fine">{tx('Every landlord call Ruby queued, placed, or finished. A second Approve tap cannot dial the same call twice.')}</p>
        {pending.length ? (
          <ul className="lp-approve-list">
            {pending.map((row) => (
              <li key={row.id}>
                <strong>{row.listingTitle}</strong>
                <p>{row.phone} · {row.question}</p>
                <p className="lp-fine">{row.statusLabel}</p>
                <div className="lp-hero-actions">
                  <button type="button" className="lp-btn lp-btn-ruby" disabled={busyId === row.id} onClick={() => decide(row.id, 'approve')}>{tx('Approve')}</button>
                  <button type="button" className="lp-btn" disabled={busyId === row.id} onClick={() => decide(row.id, 'decline')}>{tx('Decline')}</button>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="lp-fine">{tx('No landlord calls waiting for Approve.')}</p>}
        {logged.length ? (
          <ul className="lp-ruby-hub-list">
            {logged.map((row) => (
              <li key={row.id} className="lp-ruby-listing-card">
                <strong>{row.listingTitle}</strong>
                <p>{row.phone}</p>
                <p>{row.question}</p>
                <p className="lp-ruby-card-label">{row.statusLabel}</p>
                {row.summary ? <p>{row.summary}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="lp-ruby-call-notes-block">
        <h3>{tx('Drafts waiting in Approve')}</h3>
        <ApproveQueue compact heading={tx('Review each draft here. Nothing sends until you tap Approve.')} />
      </div>
    </section>
  )
}
