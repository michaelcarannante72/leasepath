import { tx } from '../i18nAuto.js'

const TOOLS = [
  { href: '#/rent-calculator', title: 'Rent Budget Calculator', detail: 'See what monthly rent fits the dollar amount you enter.' },
  { href: '#/listing-check', title: 'Scam Checker', detail: 'Paste a listing and spot red flags before you send money.' },
  { href: '#/viewing-checklist', title: 'Apartment Viewing Checklist', detail: 'What to check and photograph during a walkthrough.' },
  { href: '#/search', title: 'Sample apartment search', detail: 'Browse sample listings and compare them with a rent limit you set.' },
  { href: '#/handbook', title: 'NYC Housing Assistance & Voucher Guides', detail: 'Self-serve guides and a voucher saver for people doing the hunt themselves.' },
]

export function ToolsHubPage() {
  return (
    <article className="lp-hub">
      <p className="lp-kicker">{tx('Free')}</p>
      <h1>{tx('Free renter calculators and checklists')}</h1>
      <p className="lp-lede">{tx('Each free resource below says exactly what it does. No signup is needed.')}</p>
      <ul className="lp-tool-grid">
        {TOOLS.map((item) => (
          <li key={item.href}>
            <a href={item.href}>
              <strong>{tx(item.title)}</strong>
              <span>{tx(item.detail)}</span>
            </a>
          </li>
        ))}
      </ul>
    </article>
  )
}
