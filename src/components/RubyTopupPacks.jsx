import { useState } from 'react'
import { tx } from '../i18nAuto.js'
import { rubyFetch } from '../rubyProduct.js'
import { remainingMinutesLabel } from '../rubyMinutesUi.js'

const PACKS = [
  { id: 'plus15', minutes: 15, price: '$9' },
  { id: 'plus30', minutes: 30, price: '$15' },
]

export function RubyTopupPacks({ status, compact = false }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const canBuy = Boolean(status?.signedIn && status?.subscribed && !status?.trialing)

  const buy = async (pack) => {
    if (!canBuy || busy) return
    setBusy(pack)
    setError('')
    try {
      const { data } = await rubyFetch('/api/billing/topup', {
        method: 'POST',
        body: JSON.stringify({ pack }),
      })
      if (data.url) {
        window.location.assign(data.url)
        return
      }
      setError(data.message || tx('Checkout could not start.'))
    } catch {
      setError(tx('Checkout could not start.'))
    } finally {
      setBusy('')
    }
  }

  if (!status?.subscribed) return null

  return (
    <section className={`lp-ruby-topup${compact ? ' is-compact' : ''}`} aria-labelledby="ruby-topup-title">
      <h3 id="ruby-topup-title">{tx('Add more Ruby time')}</h3>
      <p className="lp-fine">{remainingMinutesLabel(status)}</p>
      {status?.trialing ? (
        <p className="lp-fine">{tx('Top-up packs open after the paid $19/month plan starts.')}</p>
      ) : (
        <div className="lp-hero-actions">
          {PACKS.map((pack) => (
            <button
              key={pack.id}
              type="button"
              className="lp-btn lp-btn-ruby"
              disabled={!canBuy || Boolean(busy)}
              onClick={() => buy(pack.id)}
            >
              {busy === pack.id ? tx('Opening checkout…') : tx('+{minutes} minutes · {price}', { minutes: pack.minutes, price: pack.price })}
            </button>
          ))}
        </div>
      )}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </section>
  )
}
