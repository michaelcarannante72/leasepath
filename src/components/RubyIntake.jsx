import { useState } from 'react'
import { tx } from '../i18nAuto.js'
import {
  RUBY_BOROUGHS,
  RUBY_VOUCHER_TYPES,
  bedroomChoice,
  bedroomLabel,
  readLocalSearch,
  writeLocalSearch,
} from '../rubyIntake.js'

const STEPS = ['budget', 'bedrooms', 'places', 'voucher', 'summary']

function stepIndex(step) {
  const index = STEPS.indexOf(step)
  return index < 0 ? 0 : index
}

export function RubyIntake({ dollarLimit, bedrooms, boroughs, neighborhoods, onBudget, onBedrooms, onSaveServer, onPlaces }) {
  const [local, setLocal] = useState(() => readLocalSearch())
  const [step, setStep] = useState('budget')
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const view = !editing && dollarLimit && bedrooms && step === 'budget' ? 'summary' : step
  const incomingBoroughs = Array.isArray(boroughs) ? boroughs.filter((name) => RUBY_BOROUGHS.includes(name)) : null
  const incomingNeighborhoods = typeof neighborhoods === 'string' ? neighborhoods : null
  const incomingKey = `${incomingBoroughs ? incomingBoroughs.join('|') : ''}\n${incomingNeighborhoods ?? ''}`
  const [appliedPlaces, setAppliedPlaces] = useState(incomingKey)
  if (incomingKey !== appliedPlaces) {
    setAppliedPlaces(incomingKey)
    setLocal((current) => {
      const next = {
        ...current,
        boroughs: incomingBoroughs ?? current.boroughs,
        neighborhoods: incomingNeighborhoods ?? current.neighborhoods,
      }
      writeLocalSearch(next)
      return next
    })
  }

  const persistLocal = (patch) => {
    const next = { ...local, ...patch }
    if (!next.hasVoucher) next.voucherProgram = ''
    setLocal(next)
    writeLocalSearch(next)
  }

  const go = (next) => {
    setError('')
    setEditing(true)
    setStep(next)
  }

  const saveBudget = () => {
    if (!String(dollarLimit || '').replace(/[^\d]/g, '')) {
      setError(tx('Enter the monthly rent you are willing to pay.'))
      return
    }
    go('bedrooms')
  }

  const saveBedrooms = async () => {
    const ok = await onSaveServer()
    if (!ok) {
      setError(tx('Could not save those two facts.'))
      return
    }
    go('places')
  }

  const finishPlaces = async () => {
    writeLocalSearch(local)
    if (onPlaces) await onPlaces(local)
    go('voucher')
  }

  const finishVoucher = () => {
    writeLocalSearch(local)
    go('summary')
  }

  const places = [...local.boroughs, local.neighborhoods].filter(Boolean).join(', ')
  const current = stepIndex(step)

  return (
    <section className="lp-intake" aria-labelledby="ruby-intake-title">
      {view !== 'summary' && view !== 'voucher' ? (
        <p className="lp-intake-progress">{tx('Question {n} of 3', { n: current + 1 })}</p>
      ) : null}

      {view === 'budget' ? (
        <form className="lp-intake-card" onSubmit={(event) => { event.preventDefault(); saveBudget() }}>
          <h2 id="ruby-intake-title">{tx("What's your monthly rent budget?")}</h2>
          <p className="lp-fine">{tx('How much are you willing to pay per month? This is your rent budget, not your live agent time.')}</p>
          <label>
            {tx('Max monthly rent (your budget)')}
            <input
              inputMode="numeric"
              placeholder={tx('e.g. $3,400/mo')}
              value={dollarLimit}
              onChange={(event) => onBudget(event.target.value.replace(/[^\d]/g, '').slice(0, 6))}
            />
          </label>
          <button type="submit" className="lp-btn lp-btn-ruby">{tx('Continue')}</button>
        </form>
      ) : null}

      {view === 'bedrooms' ? (
        <form className="lp-intake-card" onSubmit={(event) => { event.preventDefault(); saveBedrooms() }}>
          <h2 id="ruby-intake-title">{tx('How many bedrooms do you need?')}</h2>
          <div className="lp-intake-choices" role="group" aria-label={tx('Bedrooms needed')}>
            {[
              ['studio', 'Studio'],
              ['1', '1BR'],
              ['2', '2BR'],
              ['3', '3BR+'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`lp-btn${bedroomChoice(bedrooms) === value ? ' lp-btn-ruby' : ''}`}
                onClick={() => onBedrooms(value)}
              >
                {tx(label)}
              </button>
            ))}
          </div>
          <div className="lp-hero-actions">
            <button type="button" className="lp-btn lp-btn-ghost" onClick={() => go('budget')}>{tx('Back')}</button>
            <button type="submit" className="lp-btn lp-btn-ruby">{tx('Continue')}</button>
          </div>
        </form>
      ) : null}

      {view === 'places' ? (
        <form className="lp-intake-card" onSubmit={(event) => { event.preventDefault(); finishPlaces() }}>
          <h2 id="ruby-intake-title">{tx('Which NYC neighborhoods or boroughs are you looking in?')}</h2>
          <p className="lp-fine">{tx('Ruby uses these neighborhoods with your rent budget and bedrooms. A voucher answer, if you add one, stays on this phone.')}</p>
          <div className="lp-intake-choices" role="group" aria-label={tx('Boroughs')}>
            {RUBY_BOROUGHS.map((name) => {
              const on = local.boroughs.includes(name)
              return (
                <button
                  key={name}
                  type="button"
                  className={`lp-btn${on ? ' lp-btn-ruby' : ''}`}
                  aria-pressed={on}
                  onClick={() => persistLocal({
                    boroughs: on ? local.boroughs.filter((item) => item !== name) : [...local.boroughs, name],
                  })}
                >
                  {tx(name)}
                </button>
              )
            })}
          </div>
          <label>
            {tx('Neighborhoods, if you have some in mind')}
            <input
              value={local.neighborhoods}
              onChange={(event) => persistLocal({ neighborhoods: event.target.value.slice(0, 160) })}
              placeholder={tx('e.g. Harlem, Astoria')}
            />
          </label>
          <div className="lp-hero-actions">
            <button type="button" className="lp-btn lp-btn-ghost" onClick={() => go('bedrooms')}>{tx('Back')}</button>
            <button type="submit" className="lp-btn lp-btn-ruby">{tx('Continue')}</button>
          </div>
        </form>
      ) : null}

      {view === 'voucher' ? (
        <form className="lp-intake-card lp-intake-optional" onSubmit={(event) => { event.preventDefault(); finishVoucher() }}>
          <p className="lp-intake-progress">{tx('Optional')}</p>
          <h2 id="ruby-intake-title">{tx('Housing voucher (optional)')}</h2>
          <label className="lp-intake-check">
            <input
              type="checkbox"
              checked={local.hasVoucher}
              onChange={(event) => persistLocal({ hasVoucher: event.target.checked, voucherProgram: event.target.checked ? local.voucherProgram : '' })}
            />
            {tx('Yes, I have a housing voucher')}
          </label>
          {local.hasVoucher ? (
            <div className="lp-intake-choices" role="group" aria-label={tx('Voucher type')}>
              {RUBY_VOUCHER_TYPES.map((name) => (
                <button
                  key={name}
                  type="button"
                  className={`lp-btn${local.voucherProgram === name ? ' lp-btn-ruby' : ''}`}
                  onClick={() => persistLocal({ voucherProgram: name })}
                >
                  {name}
                </button>
              ))}
            </div>
          ) : null}
          <p className="lp-fine">{tx('This answer stays on this phone. LeasePath does not store a voucher program on the server.')}</p>
          <div className="lp-hero-actions">
            <button type="button" className="lp-btn lp-btn-ghost" onClick={() => go('places')}>{tx('Back')}</button>
            <button type="submit" className="lp-btn lp-btn-ruby">{tx('See summary')}</button>
          </div>
        </form>
      ) : null}

      {view === 'summary' ? (
        <div className="lp-intake-card">
          <h2 id="ruby-intake-title">{tx('Your search facts')}</h2>
          <ul className="lp-intake-summary">
            <li><strong>{tx('Monthly rent budget')}</strong> {dollarLimit ? `$${dollarLimit}/mo` : tx('Not set')}</li>
            <li><strong>{tx('Bedrooms needed')}</strong> {bedroomLabel(bedrooms)}</li>
            <li><strong>{tx('Neighborhoods or boroughs')}</strong> {places || tx('Anywhere in NYC')}</li>
            {local.hasVoucher ? (
              <li><strong>{tx('Housing voucher')}</strong> {local.voucherProgram || tx('Yes, kept on this phone')}</li>
            ) : null}
          </ul>
          <button type="button" className="lp-btn" onClick={() => { setEditing(true); setStep('budget') }}>{tx('Edit search facts')}</button>
        </div>
      ) : null}

      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </section>
  )
}
