import { useEffect, useState } from 'react'
import { tx } from '../i18nAuto.js'
import { openAccount } from '../landing.js'
import { RUBY_MINUTES_PER_MONTH, RUBY_PRICE_LABEL, rubyFetch } from '../rubyProduct.js'
import { RubyTopupPacks } from './RubyTopupPacks.jsx'
import { remainingMinutesLabel } from '../rubyMinutesUi.js'

const TRIAL_CONSENT = 'I understand my 72-hour free trial automatically converts to $19/month unless I cancel before it ends'
const TRIAL_DISCLOSURE = 'After the 72-hour (3-day) free trial ends, you will be automatically charged $19/month unless you cancel before the trial ends. You can cancel online anytime in one click.'

export function PricingPage({ signedIn }) {
  const [status, setStatus] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [trialConsent, setTrialConsent] = useState(false)

  useEffect(() => {
    rubyFetch('/api/ruby/status').then(({ data }) => setStatus(data)).catch(() => {})
  }, [])

  const price = status?.priceLabel || RUBY_PRICE_LABEL
  const minutes = status?.trialing ? (status.minutesPerMonth || 5) : (status?.minutesPerMonth || RUBY_MINUTES_PER_MONTH)

  const startCheckout = async () => {
    if (!signedIn) {
      openAccount()
      return
    }
    if (!trialConsent) {
      setError(tx('Tick the trial consent box before starting checkout.'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const { response, data } = await rubyFetch('/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ trialConsent: true }),
      })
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
      <h1>{tx('Ruby — 72-hour free trial, then $19/month')}</h1>
      <p className="lp-lede">{tx('Talk with Ruby live, check listings against your rent budget, and send landlord notes only after you tap Approve.')}</p>
      <div className="lp-tier-grid">
        <section className="lp-tier lp-tier-paid" aria-labelledby="ruby-plan-title">
          <p className="lp-tier-label">{tx('Ruby')}</p>
          <h2 id="ruby-plan-title">{tx('72-hour free trial, then')} {price}</h2>
          <ul>
            <li>{tx('Live AI video apartment hunter')}</li>
            <li>{minutes} {tx('minutes of live agent time each month')}</li>
            <li>{tx('Listing search and match checks against your monthly rent budget')}</li>
            <li>{tx('One-tap Approve queue for landlord outreach')}</li>
          </ul>
          {status?.subscribed ? (
            <div className="lp-hero-actions">
              <a className="lp-btn lp-btn-ruby" href="#/ruby">{tx('Start Video Call')}</a>
              <button type="button" className="lp-btn lp-btn-ghost" onClick={openPortal} disabled={busy}>{tx('Cancel anytime')}</button>
            </div>
          ) : (
            <div className="lp-trial-box">
              <p className="lp-trial-disclosure">{tx(TRIAL_DISCLOSURE)}</p>
              <label className="lp-trial-consent">
                <input
                  type="checkbox"
                  checked={trialConsent}
                  onChange={(event) => setTrialConsent(event.target.checked)}
                />
                {tx(TRIAL_CONSENT)}
              </label>
              <div className="lp-hero-actions">
                <button
                  type="button"
                  className="lp-btn lp-btn-ruby"
                  onClick={startCheckout}
                  disabled={busy || (signedIn && !trialConsent)}
                >
                  {signedIn ? tx('Start Free Trial') : tx('Sign in to start the free trial')}
                </button>
                <button type="button" className="lp-btn lp-btn-ghost" onClick={openPortal} disabled={busy || !signedIn}>
                  {tx('Cancel anytime')}
                </button>
              </div>
            </div>
          )}
          {status?.subscribed ? <p className="lp-fine">{remainingMinutesLabel(status)}</p> : null}
          {status?.subscribed ? <RubyTopupPacks status={status} /> : null}
          {status?.preview ? <p className="lp-fine">{tx('Preview mode is on because Nuance Labs is not configured. You can still try the Ruby workspace and Approve queue.')}</p> : null}
        </section>
        <section className="lp-tier" aria-labelledby="free-plan-title">
          <p className="lp-tier-label">{tx('Always free')}</p>
          <h2 id="free-plan-title">{tx('NYC Renter Resources')}</h2>
          <ul>
            <li>{tx('Rent Budget Calculator — see what monthly rent fits the dollar amount you enter')}</li>
            <li>{tx('Scam Checker — spot red flags before you send money')}</li>
            <li>{tx('Apartment Viewing Checklist — what to check during a walkthrough')}</li>
            <li>{tx('NYC Housing Assistance guides — self-serve guides and a letter saver')}</li>
          </ul>
          <a className="lp-btn lp-btn-ghost" href="#/handbook">{tx('Open free Resources')}</a>
        </section>
      </div>
      <p className="lp-fine">{tx('NYC Renter Resources and guides are always free. No signup is needed.')}</p>
      <p className="lp-fine">{tx('Ruby is an AI assistant, not a person.')}</p>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </article>
  )
}
