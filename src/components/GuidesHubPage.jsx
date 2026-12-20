import { tx } from '../i18nAuto.js'

const GUIDES = [
  { href: '#/plan', title: 'Save your voucher', detail: 'Keep the figures from your letter on this phone. This stays on the device unless you sign in.' },
  { href: '#/steps', title: 'Search steps', detail: 'A checklist from paperwork to viewing.' },
  { href: '#/borough-guides', title: 'Borough guides', detail: 'Practical notes for each borough.' },
  { href: '#/shelter-roadmap', title: 'Shelter to keys', detail: 'A plain timeline if you are coming from shelter or an SRO.' },
  { href: '#/docs-tracker', title: 'Document deadlines', detail: 'Keep dates on this device.' },
  { href: '#/viewing-checklist', title: 'Viewing checklist', detail: 'What to ask and what to photograph.' },
  { href: '#/after-you-find', title: 'After you find a place', detail: 'Inspection, packet, and move-in notes.' },
  { href: '#/know-your-rights', title: 'Know your rights', detail: 'Source-of-income rules in NYC.' },
  { href: '#/rent-calculator', title: 'Rent-limit calculator', detail: 'Compare an asking rent with the dollar amount on your paperwork.' },
  { href: '#/scam-alerts', title: 'Scam alerts', detail: 'Common traps aimed at people searching with a voucher.' },
  { href: '#/caseworker-pack', title: 'Caseworker pack', detail: 'A shareable packet of the pages you used.' },
  { href: '#/resources', title: 'Resources', detail: 'Food, legal aid, and official city links.' },
]

export function GuidesHubPage() {
  return (
    <article className="lp-hub">
      <p className="lp-kicker">{tx('Free · self-serve')}</p>
      <h1>{tx('Voucher Resources')}</h1>
      <p className="lp-lede">{tx('A separate section for people who want to do the apartment hunt themselves. Save your voucher details here. Your worker still decides what applies to your case.')}</p>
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
