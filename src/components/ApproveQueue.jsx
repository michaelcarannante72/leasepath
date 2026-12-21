import { useEffect, useState } from 'react'
import { tx } from '../i18nAuto.js'
import { rubyFetch } from '../rubyProduct.js'

export function ApproveQueue({ compact = false, hideWhenEmpty = false, heading = '' }) {
  const [inquiries, setInquiries] = useState([])
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { response, data } = await rubyFetch('/api/ruby/inquiries')
        if (cancelled) return
        if (response.status === 401) {
          setInquiries([])
          return
        }
        setInquiries(Array.isArray(data.inquiries) ? data.inquiries : [])
      } catch {
        if (!cancelled) setError(tx('The Approve queue could not load.'))
      }
    })()
    const reload = () => {
      rubyFetch('/api/ruby/inquiries').then(({ response, data }) => {
        if (cancelled) return
        if (response.status === 401) {
          setInquiries([])
          return
        }
        setInquiries(Array.isArray(data.inquiries) ? data.inquiries : [])
      }).catch(() => {
        if (!cancelled) setError(tx('The Approve queue could not load.'))
      })
    }
    window.addEventListener('leasepath:inquiries', reload)
    return () => {
      cancelled = true
      window.removeEventListener('leasepath:inquiries', reload)
    }
  }, [])

  const decide = async (id, action) => {
    if (busyId) return
    setBusyId(id)
    setError('')
    try {
      const { data } = await rubyFetch(`/api/ruby/inquiries/${id}/${action}`, {
        method: 'POST',
        body: JSON.stringify(action === 'approve' ? { approve: true } : {}),
      })
      if (data.inquiry) {
        setInquiries((rows) => rows.map((row) => (row.id === id ? data.inquiry : row)))
      } else {
        setError(data.message || tx('That tap could not be saved.'))
      }
    } catch {
      setError(tx('That tap could not be saved.'))
    } finally {
      setBusyId('')
    }
  }

  const queued = inquiries.filter((row) => row.status === 'queued')
  const rest = inquiries.filter((row) => row.status !== 'queued')

  if (hideWhenEmpty && queued.length === 0 && rest.length === 0 && !error) return null

  return (
    <section className={compact ? 'lp-approve is-compact' : 'lp-approve'} aria-labelledby="approve-title">
      <h2 id="approve-title">{heading || tx('Approve queue')}</h2>
      <p>{tx('Ruby drafts inquiries here. Nothing goes to a landlord or broker until you tap Approve. A second tap cannot send the same draft twice.')}</p>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {queued.length === 0 ? <p className="lp-fine">{tx('No drafts waiting.')}</p> : null}
      <ul className="lp-approve-list">
        {queued.map((row) => (
          <li key={row.id}>
            <strong>{row.listingTitle}</strong>
            <pre>{row.draft}</pre>
            <div className="lp-hero-actions">
              <button type="button" className="lp-btn lp-btn-ruby" disabled={busyId === row.id} onClick={() => decide(row.id, 'approve')}>{tx('Approve')}</button>
              <button type="button" className="lp-btn" disabled={busyId === row.id} onClick={() => decide(row.id, 'decline')}>{tx('Decline')}</button>
            </div>
          </li>
        ))}
      </ul>
      {rest.length ? (
        <ul className="lp-approve-done">
          {rest.map((row) => (
            <li key={row.id}><strong>{row.listingTitle}</strong> · {row.status === 'held' ? tx('Approve recorded · live send is off') : row.status}</li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
