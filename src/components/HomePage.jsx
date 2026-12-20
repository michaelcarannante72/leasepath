import { tx } from '../i18nAuto.js'
import { RUBY_MINUTES_PER_MONTH, RUBY_PRICE_LABEL } from '../rubyProduct.js'

const FREE_TOOLS = [
  { href: '#/handbook', title: 'NYC voucher guides', detail: 'Steps, borough notes, shelter-to-keys roadmap, and document deadlines.' },
  { href: '#/rent-calculator', title: 'Rent-limit calculator', detail: 'Compare an asking rent with the dollar amount on your paperwork.' },
  { href: '#/listing-check', title: 'Listing and scam checker', detail: 'Paste a listing. Flag fee asks, wire requests, and no-voucher ads.' },
  { href: '#/resources', title: 'Renter resources', detail: 'Food, shelter, legal aid, and official city pages. No account needed.' },
  { href: '#/scam-alerts', title: 'Scam alerts', detail: 'Common traps aimed at people searching with a voucher.' },
  { href: '#/steps', title: 'Search checklist', detail: 'A plain sequence from shopping letter to viewing to keys.' },
]

export function HomePage() {
  return (
    <div className="lp-home">
      <section className="lp-hero" aria-labelledby="home-title">
        <p className="lp-kicker">{tx('For NYC renters')}</p>
        <h1 id="home-title">{tx('Hunt for an apartment on your own, or let Ruby hunt with you.')}</h1>
        <p className="lp-lede">
          {tx('Free self-serve guides for voucher holders. Paid Ruby is an AI apartment hunter that searches by dollar limit and bedroom size, then drafts landlord notes you approve.')}
        </p>
        <div className="lp-hero-actions">
          <a className="lp-btn lp-btn-primary" href="#/handbook">{tx('Start with free guides')}</a>
          <a className="lp-btn lp-btn-ruby" href="#/ruby">{tx('Talk to Ruby')}</a>
        </div>
        <p className="lp-fine">{tx('Ruby is an AI assistant, not a person. Not affiliated with HRA, NYCHA, or any government agency.')}</p>
      </section>

      <section className="lp-tiers" aria-labelledby="tiers-title">
        <h2 id="tiers-title">{tx('Two ways to use LeasePath')}</h2>
        <div className="lp-tier-grid">
          <article className="lp-tier">
            <p className="lp-tier-label">{tx('Free')}</p>
            <h3>{tx('Self-serve search kit')}</h3>
            <p>{tx('Guides, checklists, a rent-limit calculator, and a scam checker. Built for renters doing the hunt themselves.')}</p>
            <a className="lp-btn" href="#/tools">{tx('Open free tools')}</a>
          </article>
          <article className="lp-tier lp-tier-paid">
            <p className="lp-tier-label">{tx('Paid · Ruby')}</p>
            <h3>{tx('Agentic AI apartment hunter')}</h3>
            <p>{RUBY_PRICE_LABEL}. {RUBY_MINUTES_PER_MONTH} {tx('live Ruby minutes each month. Ruby searches, drafts inquiries, and waits for your Approve tap.')}</p>
            <a className="lp-btn lp-btn-ruby" href="#/pricing">{tx('See Ruby pricing')}</a>
          </article>
        </div>
      </section>

      <section className="lp-tools" aria-labelledby="free-tools-title">
        <h2 id="free-tools-title">{tx('Free tools')}</h2>
        <ul className="lp-tool-grid">
          {FREE_TOOLS.map((tool) => (
            <li key={tool.href}>
              <a href={tool.href}>
                <strong>{tx(tool.title)}</strong>
                <span>{tx(tool.detail)}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
