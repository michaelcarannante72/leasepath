import { tx } from '../i18nAuto.js'
import { RUBY_MINUTES_PER_MONTH, RUBY_PRICE_LABEL } from '../rubyProduct.js'

const VOUCHER_LINKS = [
  { href: '#/plan', title: 'Save your voucher', detail: 'Keep the figures from your letter on this phone. Search can compare sample rents with them.' },
  { href: '#/handbook', title: 'Voucher Resources', detail: 'Self-serve guides, checklists, and letter tools for people doing the hunt themselves.' },
  { href: '#/rent-calculator', title: 'Rent-limit calculator', detail: 'Compare an asking rent with the dollar amount you enter.' },
  { href: '#/listing-check', title: 'Listing checker', detail: 'Paste a listing and check rent, fees, and scam signals.' },
]

const HOW_STEPS = [
  {
    n: '1',
    title: 'Talk to Ruby live',
    detail: 'Set your monthly rent limit and bedroom count in a quick voice or video session.',
  },
  {
    n: '2',
    title: 'She checks listings for you',
    detail: 'Paste any listing link or browse matching listings; Ruby flags what fits your budget.',
  },
  {
    n: '3',
    title: 'One-tap landlord outreach',
    detail: 'Ruby writes tailored landlord inquiries and holds every message in your Approve queue until you tap send.',
  },
]

export function HomePage() {
  return (
    <div className="lp-home">
      <section className="lp-hero" aria-labelledby="home-title">
        <div className="lp-hero-inner">
          <div className="lp-hero-copy">
            <p className="lp-kicker">{tx('Ruby · Live voice & video AI apartment hunter')}</p>
            <h1 id="home-title">{tx('Ruby is your live voice & video AI apartment hunter')}</h1>
            <p className="lp-lede">
              {tx('Tell her your budget and bedrooms. She checks listings and writes your landlord messages. You send them with one tap.')}
            </p>
            <p className="lp-hero-price">{RUBY_PRICE_LABEL} · {RUBY_MINUTES_PER_MONTH} {tx('live minutes/month')}</p>
            <div className="lp-hero-actions">
              <a className="lp-btn lp-btn-ruby" href="#/pricing">{tx('Start with Ruby — $19/mo')}</a>
              <a className="lp-btn lp-btn-ghost" href="#/ruby">{tx('Start Video Call')}</a>
            </div>
            <p className="lp-hero-secondary">
              <a href="#/tools">{tx('Free renter tools')}</a>
            </p>
            <p className="lp-fine">{tx('Ruby is an AI assistant, not a person. Not affiliated with any government agency.')}</p>
          </div>

          <aside className="lp-ruby-card" aria-label={tx('Ruby preview')}>
            <div className="lp-ruby-card-glow" aria-hidden="true" />
            <header className="lp-ruby-card-head">
              <div className="lp-ruby-avatar" aria-hidden="true">R</div>
              <div>
                <p className="lp-ruby-card-name">{tx('Ruby')}</p>
                <p className="lp-ruby-card-status"><span className="lp-live-dot" aria-hidden="true" />{tx('Live persona · AI, not a person')}</p>
              </div>
              <p className="lp-ruby-chip">{RUBY_MINUTES_PER_MONTH} {tx('min / mo')}</p>
            </header>
            <div className="lp-ruby-card-search">
              <p className="lp-ruby-card-label">{tx('Example search')}</p>
              <p>{tx('Budget $3,400 · 1 bedroom · NYC')}</p>
              <div className="lp-ruby-listing">
                <strong>{tx('Sunlit 1-bed near the train')}</strong>
                <span>{tx('Asking $3,250 · fits the dollar limit')}</span>
              </div>
            </div>
            <div className="lp-ruby-card-approve">
              <p className="lp-ruby-card-label">{tx('Approve queue')}</p>
              <p>{tx('Draft ready for the landlord. Nothing sends until you tap.')}</p>
              <div className="lp-hero-actions">
                <span className="lp-btn lp-btn-ruby">{tx('Approve')}</span>
                <span className="lp-btn lp-btn-ghost">{tx('Decline')}</span>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <section className="lp-how-strip" aria-labelledby="how-title">
        <div className="lp-band-inner">
          <h2 id="how-title">{tx('How Ruby works')}</h2>
          <ol className="lp-how">
            {HOW_STEPS.map((step) => (
              <li key={step.n}>
                <span className="lp-how-n" aria-hidden="true">{step.n}</span>
                <strong>{tx(step.title)}</strong>
                <span>{tx(step.detail)}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="lp-band" aria-labelledby="tiers-title">
        <div className="lp-band-inner">
          <h2 id="tiers-title">{tx('Ruby hunts. You tap Approve.')}</h2>
          <div className="lp-tier-grid">
            <article className="lp-tier lp-tier-paid">
              <p className="lp-tier-label">{tx('Paid · Ruby')}</p>
              <h3>{tx('AI apartment hunter')}</h3>
              <p>{RUBY_PRICE_LABEL}. {RUBY_MINUTES_PER_MONTH} {tx('live Ruby minutes each month. Ruby searches, drafts inquiries, and waits for your Approve tap.')}</p>
              <a className="lp-btn lp-btn-ruby" href="#/pricing">{tx('Start with Ruby — $19/mo')}</a>
            </article>
            <article className="lp-tier">
              <p className="lp-tier-label">{tx('Free')}</p>
              <h3>{tx('Self-serve search kit')}</h3>
              <p>{tx('Calculators, listing checks, and checklists for renters who want to hunt on their own.')}</p>
              <a className="lp-btn lp-btn-ghost" href="#/tools">{tx('Open free tools')}</a>
            </article>
          </div>
        </div>
      </section>

      <section className="lp-band lp-band-alt" aria-labelledby="voucher-resources-title">
        <div className="lp-band-inner">
          <p className="lp-kicker">{tx('Separate self-serve section')}</p>
          <h2 id="voucher-resources-title">{tx('Voucher Resources')}</h2>
          <p className="lp-lede">{tx('Looking for voucher paperwork tools? They live here, apart from Ruby. Save your voucher details on this phone and use the free guides at your own pace.')}</p>
          <ul className="lp-tool-grid">
            {VOUCHER_LINKS.map((tool) => (
              <li key={tool.href}>
                <a href={tool.href}>
                  <strong>{tx(tool.title)}</strong>
                  <span>{tx(tool.detail)}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
