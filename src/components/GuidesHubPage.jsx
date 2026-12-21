import { tx } from '../i18nAuto.js'

const TOOLS = [
  { href: '#/rent-calculator', title: 'Rent Budget Calculator', detail: 'See what monthly rent fits the dollar amount you enter.' },
  { href: '#/listing-check', title: 'Scam Checker', detail: 'Paste a listing and spot red flags before you send money.' },
  { href: '#/viewing-checklist', title: 'Apartment Viewing Checklist', detail: 'What to check and photograph during a walkthrough.' },
  { href: '#/search', title: 'Sample apartment search', detail: 'Browse sample listings and compare them with a rent limit you set.' },
]

const GUIDES = [
  { href: '#/plan', title: 'Save your voucher', detail: 'Keep the figures from your letter on this phone. This stays on the device unless you sign in.' },
  { href: '#/steps', title: 'Apartment search steps', detail: 'A checklist from paperwork to viewing and lease signing.' },
  { href: '#/borough-guides', title: 'NYC borough guides', detail: 'Practical apartment-search notes for each borough.' },
  { href: '#/shelter-roadmap', title: 'Shelter to keys', detail: 'A plain timeline if you are coming from shelter or an SRO.' },
  { href: '#/docs-tracker', title: 'Document deadlines', detail: 'Keep housing paperwork dates on this device.' },
  { href: '#/after-you-find', title: 'After you find a place', detail: 'Inspection, packet, and move-in notes.' },
  { href: '#/know-your-rights', title: 'Know your rights', detail: 'NYC source-of-income rules for apartment searches.' },
  { href: '#/scam-alerts', title: 'Housing scam alerts', detail: 'Common traps aimed at people searching for an apartment.' },
  { href: '#/caseworker-pack', title: 'Caseworker pack', detail: 'A shareable packet of the pages you used.' },
  { href: '#/resources', title: 'City help links', detail: 'Food, legal aid, and official city pages.' },
]

export function GuidesHubPage() {
  return (
    <article className="lp-hub">
      <p className="lp-kicker">{tx('Free · no signup needed')}</p>
      <h1>{tx('Resources')}</h1>
      <p className="lp-lede">{tx('Free NYC renter calculators, checklists, and housing assistance guides. Each item says what it does.')}</p>

      <h2>{tx('Free renter calculators and checklists')}</h2>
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

      <h2>{tx('NYC Housing Assistance & Voucher Guides')}</h2>
      <p className="lp-lede">{tx('Self-serve guides and a voucher saver for people doing the apartment hunt themselves. Your worker still decides what applies to your case.')}</p>
      <ul className="lp-tool-grid">
        {GUIDES.map((item) => (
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
