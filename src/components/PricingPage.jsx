import { useEffect, useState } from 'react'
import { tx } from '../i18nAuto.js'
import { openAccount } from '../landing.js'
import { RUBY_MINUTES_PER_MONTH, RUBY_PRICE_LABEL, rubyFetch } from '../rubyProduct.js'

export function PricingPage({ signedIn }) {
  const [status, setStatus] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    rubyFetch('/api/ruby/status').then(({ data }) => setStatus(data)).catch(() => {})
  }, [])

  const price = status?.priceLabel || RUBY_PRICE_LABEL
  const minutes = status?.minutesPerMonth || RUBY_MINUTES_PER_MONTH

  const startCheckout = async () => {
    if (!signedIn) {
      openAccount()
      return
    }
    setBusy(true)
    setError('')
    try {
      const { response, data } = await rubyFetch('/api/billing/checkout', { method: 'POST', body: '{}' })
      if (data.url) {
        window.location.href = data.url
        return
      }
      setError(data.message || (response.status === 503 ? tx('Ruby checkout is not open on this server yet.') : tx('Checkout could not start.')))
    } catch {
      setError(tx('Checkout could not start.'))
    } finally {
      setBusy(false)
    }
  }

  const openPortal = async () => {
    setBusy(true)
    setError('')
    try {
      const { data } = await rubyFetch('/api/billing/portal', { method: 'POST', body: '{}' })
      if (data.url) window.location.href = data.url
      else setError(data.message || tx('The billing portal could not open.'))
    } catch {
      setError(tx('The billing portal could not open.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="lp-pricing">
      <p className="lp-kicker">{tx('Pricing')}</p>
      <h1>{tx('Ruby is the plan. Free tools stay open.')}</h1>
      <p className="lp-lede">{tx('Start with Ruby when you want an AI apartment hunter on your side. The free kit stays available if you would rather search yourself.')}</p>
      <div className="lp-tier-grid">
        <section className="lp-tier lp-tier-paid" aria-labelledby="ruby-plan-title">
          <p className="lp-tier-label">{tx('Paid · Ruby')}</p>
          <h2 id="ruby-plan-title">{price}</h2>
          <ul>
            <li>{minutes} {tx('live Ruby minutes each month')}</li>
            <li>{tx('Search by dollar limit and bedroom size')}</li>
            <li>{tx('Draft landlord inquiries as Ruby, for you')}</li>
            <li>{tx('Nothing is sent until you tap Approve')}</li>
          </ul>
          {status?.subscribed ? (
            <div className="lp-hero-actions">
              <a className="lp-btn lp-btn-ruby" href="#/ruby">{tx('Meet Ruby')}</a>
              <button type="button" className="lp-btn lp-btn-ghost" onClick={openPortal} disabled={busy}>{tx('Manage billing')}</button>
            </div>
          ) : (
            <button type="button" className="lp-btn lp-btn-ruby" onClick={startCheckout} disabled={busy}>
              {signedIn ? tx('Start with Ruby — $19/mo') : tx('Sign in to start with Ruby')}
            </button>
          )}
          {status?.preview ? <p className="lp-fine">{tx('Preview mode is on because Nuance Labs is not configured. You can still try the Ruby workspace and Approve queue.')}</p> : null}
        </section>
        <section className="lp-tier" aria-labelledby="free-plan-title">
          <p className="lp-tier-label">{tx('Free')}</p>
          <h2 id="free-plan-title">$0</h2>
          <ul>
            <li>{tx('Self-serve guides and checklists')}</li>
            <li>{tx('Rent-limit calculator')}</li>
            <li>{tx('Listing and scam checker')}</li>
            <li>{tx('Resources for a self-serve search')}</li>
          </ul>
          <a className="lp-btn lp-btn-ghost" href="#/tools">{tx('Use the free kit')}</a>
        </section>
      </div>
      <p className="lp-fine">{tx('Ruby is an AI assistant, not a person.')}</p>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </article>
  )
}
