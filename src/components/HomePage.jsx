import { tx } from '../i18nAuto.js'
import { Icon } from './Icon.jsx'
import { RUBY_MINUTES_PER_MONTH, RUBY_PRICE_LABEL } from '../rubyProduct.js'

const VOUCHER_LINKS = [
  { href: '#/plan', title: 'Save your voucher', detail: 'Keep the figures from your letter on this phone. Search can compare sample rents with them.', icon: 'heart' },
  { href: '#/handbook', title: 'NYC Housing Assistance & Voucher Guides', detail: 'Self-serve guides and a voucher saver for people doing the hunt themselves.', icon: 'blog' },
  { href: '#/rent-calculator', title: 'Rent Budget Calculator', detail: 'See what monthly rent fits the dollar amount you enter.', icon: 'card' },
  { href: '#/listing-check', title: 'Scam Checker', detail: 'Paste a listing and spot red flags before you send money.', icon: 'search' },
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
            <p className="lp-hero-price">{RUBY_PRICE_LABEL} · {RUBY_MINUTES_PER_MONTH} {tx('minutes of live agent time each month')}</p>
            <div className="lp-hero-actions">
              <a className="lp-btn lp-btn-ruby" href="#/pricing">{tx('Start with Ruby — $19/mo')}</a>
              <a className="lp-btn lp-btn-ghost" href="#/ruby">{tx('Start Video Call')}</a>
            </div>
            <p className="lp-hero-secondary">
              <a href="#/handbook">{tx('Free Resources')}</a>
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
              <p className="lp-ruby-chip">{RUBY_MINUTES_PER_MONTH} {tx('minutes of live agent time each month')}</p>
            </header>
            <div className="lp-imessage" aria-label={tx('Example conversation with Ruby')}>
              <div className="lp-imessage-row is-you">
                <p className="lp-imessage-who">{tx('You')}</p>
                <p className="lp-imessage-bubble">{tx("I'm looking for a 1-bedroom in NYC under $3,400.")}</p>
              </div>
              <div className="lp-imessage-row is-ruby">
                <p className="lp-imessage-who">{tx('Ruby — AI Apartment Hunter · video agent')}</p>
                <p className="lp-imessage-bubble">{tx('Found a sunlit 1-bed near the train for $3,250/mo. I drafted your landlord note — tap Approve whenever you want me to send it.')}</p>
              </div>
              <div className="lp-imessage-approve">
                <p className="lp-fine">{tx('Ruby is an AI video agent, not a person. Nothing sends until you tap.')}</p>
                <div className="lp-hero-actions">
                  <span className="lp-btn lp-btn-ruby">{tx('Approve')}</span>
                  <span className="lp-btn lp-btn-ghost">{tx('Decline')}</span>
                </div>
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
              <p>{RUBY_PRICE_LABEL}. {RUBY_MINUTES_PER_MONTH} {tx('minutes of live agent time each month. Ruby searches, drafts inquiries, and waits for your Approve tap.')}</p>
              <a className="lp-btn lp-btn-ruby" href="#/pricing">{tx('Start with Ruby — $19/mo')}</a>
            </article>
            <article className="lp-tier">
              <p className="lp-tier-label">{tx('Free')}</p>
              <h3>{tx('NYC Renter Resources')}</h3>
              <p>{tx('Rent Budget Calculator, Scam Checker, viewing checklist, and housing assistance guides. Always free, no signup needed.')}</p>
              <a className="lp-btn lp-btn-ghost" href="#/handbook">{tx('Open free Resources')}</a>
            </article>
          </div>
        </div>
      </section>

      <section className="lp-band lp-band-alt" aria-labelledby="voucher-resources-title">
        <div className="lp-band-inner">
          <p className="lp-kicker">{tx('Separate self-serve section')}</p>
          <h2 id="voucher-resources-title">{tx('Voucher Resources')}</h2>
          <p className="lp-lede">{tx('Looking for voucher paperwork tools? They live here, apart from Ruby. Save your voucher details on this phone and use the free guides at your own pace.')}</p>
          <ul className="resource-hub-grid">
            {VOUCHER_LINKS.map((tool) => (
              <li key={tool.href}>
                <a className="resource-hub-card" href={tool.href}>
                  <span className="resource-hub-icon" aria-hidden="true"><Icon name={tool.icon} size={18} /></span>
                  <span className="resource-hub-copy">
                    <strong>{tx(tool.title)}</strong>
                    <span>{tx(tool.detail)}</span>
                  </span>
                  <span className="resource-hub-chevron" aria-hidden="true"><Icon name="chevron" size={18} /></span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
