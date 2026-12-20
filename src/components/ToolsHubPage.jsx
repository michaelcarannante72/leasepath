import { tx } from '../i18nAuto.js'

const TOOLS = [
  { href: '#/rent-calculator', title: 'Rent-limit calculator', detail: 'See how an asking rent sits next to the dollar amount you enter.' },
  { href: '#/listing-check', title: 'Listing checker', detail: 'Paste a listing and check rent, fees, and scam signals.' },
  { href: '#/scam-alerts', title: 'No-voucher and scam checker', detail: 'Ads that refuse vouchers, fee demands, and wire requests.' },
  { href: '#/plan', title: 'My voucher notes', detail: 'Keep the dollar limit and household notes on this device.' },
  { href: '#/search', title: 'Search links', detail: 'Open popular voucher searches with a rent limit already set.' },
  { href: '#/caseworker-pack', title: 'Caseworker pack', detail: 'A shareable packet of the pages you used.' },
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
    </article>
  )
}
