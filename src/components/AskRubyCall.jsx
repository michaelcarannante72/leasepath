import { useState } from 'react'
import { tx } from '../i18nAuto.js'
import { rubyFetch } from '../rubyProduct.js'

const PRESETS = [
  { id: 'pets', label: 'Pet policy' },
  { id: 'available', label: 'Still available?' },
  { id: 'viewing', label: 'Viewing times' },
  { id: 'apply', label: 'Application steps' },
]

export function AskRubyCall({ listing, mentionVoucher = false, onQueued, compact = false }) {
  const [open, setOpen] = useState(false)
  const [preset, setPreset] = useState('available')
  const [question, setQuestion] = useState('')
  const [phone, setPhone] = useState(() => String(listing?.phone || listing?.contact || ''))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const queue = async () => {
    setBusy(true)
    setMessage('')
    try {
      const { data } = await rubyFetch('/api/ruby/calls', {
        method: 'POST',
        body: JSON.stringify({
          listingTitle: listing?.title || 'Apartment',
          listingUrl: listing?.url || '',
          phone,
          preset,
          question,
          mentionVoucher: mentionVoucher === true,
        }),
      })
      if (data.ok) {
        setMessage(data.message || tx('Call queued. Nothing dials until you tap Approve.'))
        window.dispatchEvent(new Event('leasepath:calls'))
        onQueued?.(data.call)
      } else {
        setMessage(data.message || tx('That call could not be queued.'))
      }
    } catch {
      setMessage(tx('That call could not be queued.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`lp-ask-call${compact ? ' is-compact' : ''}`}>
      <button
        type="button"
        className={compact ? 'lp-btn lp-ruby-call-compact' : 'lp-btn'}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        {compact ? tx('Call') : tx('Ask Ruby to Call')}
      </button>
      {open ? (
        <div className="lp-ask-call-panel">
          <p className="lp-fine">{tx('Ruby is an AI assistant. The call waits in Approve. Nothing dials until you tap Approve.')}</p>
          <div className="lp-ask-call-chips">
            {PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`lp-chip${preset === item.id ? ' is-current' : ''}`}
                onClick={() => setPreset(item.id)}
              >
                {tx(item.label)}
              </button>
            ))}
          </div>
          <label>
            {tx('Landlord or leasing office phone')}
            <input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" autoComplete="tel" />
          </label>
          <label>
            {tx('Custom question')}
            <input value={question} onChange={(event) => setQuestion(event.target.value.slice(0, 280))} />
          </label>
          <button type="button" className="lp-btn lp-btn-ruby" disabled={busy} onClick={queue}>
            {busy ? tx('Queueing…') : tx('Queue call for Approve')}
          </button>
          {message ? <p className="lp-fine" role="status">{message}</p> : null}
        </div>
      ) : null}
    </div>
  )
}
