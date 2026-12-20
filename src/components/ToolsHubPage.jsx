import { tx } from '../i18nAuto.js'

const TOOLS = [
  { href: '#/rent-calculator', title: 'Rent-limit calculator', detail: 'See how an asking rent sits next to the dollar amount you enter.' },
  { href: '#/listing-check', title: 'Listing checker', detail: 'Paste a listing and check rent, fees, and scam signals.' },
  { href: '#/search', title: 'Search samples', detail: 'Browse sample listings with a rent limit already set.' },
  { href: '#/viewing-checklist', title: 'Viewing checklist', detail: 'What to ask and what to photograph.' },
]

export function ToolsHubPage() {
  return (
    <article className="lp-hub">
      <p className="lp-kicker">{tx('Free')}</p>
      <h1>{tx('Renter tools')}</h1>
      <p className="lp-lede">{tx('Calculators and checkers you can use without a paid plan.')}</p>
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
      <p className="lp-fine"><a href="#/handbook">{tx('Voucher Resources')}</a></p>
    </article>
  )
}
