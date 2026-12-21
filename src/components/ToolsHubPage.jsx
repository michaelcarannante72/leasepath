import { tx } from '../i18nAuto.js'
import { Icon } from './Icon.jsx'

const TOOLS = [
  { href: '#/rent-calculator', title: 'Rent Budget Calculator', detail: 'See what monthly rent fits the dollar amount you enter.', icon: 'card' },
  { href: '#/listing-check', title: 'Scam Checker', detail: 'Paste a listing and spot red flags before you send money.', icon: 'search' },
  { href: '#/viewing-checklist', title: 'Apartment Viewing Checklist', detail: 'What to check and photograph during a walkthrough.', icon: 'check' },
  { href: '#/search', title: 'Sample apartment search', detail: 'Browse sample listings and compare them with a rent limit you set.', icon: 'home' },
  { href: '#/handbook', title: 'NYC Housing Assistance & Voucher Guides', detail: 'Self-serve guides and a voucher saver for people doing the hunt themselves.', icon: 'blog' },
]

export function ToolsHubPage() {
  return (
    <article className="lp-hub">
      <p className="lp-kicker">{tx('Free')}</p>
      <h1>{tx('Free renter calculators and checklists')}</h1>
      <p className="lp-lede">{tx('No signup is needed.')}</p>
      <ul className="resource-hub-grid">
        {TOOLS.map((item) => (
          <li key={item.href}>
            <a className="resource-hub-card" href={item.href}>
              <span className="resource-hub-icon" aria-hidden="true"><Icon name={item.icon} size={18} /></span>
              <span className="resource-hub-copy">
                <strong>{tx(item.title)}</strong>
                <span>{tx(item.detail)}</span>
              </span>
              <span className="resource-hub-chevron" aria-hidden="true"><Icon name="chevron" size={18} /></span>
            </a>
          </li>
        ))}
      </ul>
    </article>
  )
}
