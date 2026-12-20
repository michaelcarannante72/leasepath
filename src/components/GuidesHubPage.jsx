import { tx } from '../i18nAuto.js'

const GUIDES = [
  { href: '#/steps', title: 'Search steps', detail: 'A checklist from paperwork to viewing.' },
  { href: '#/borough-guides', title: 'Borough guides', detail: 'Practical notes for each borough.' },
  { href: '#/shelter-roadmap', title: 'Shelter to keys', detail: 'A plain timeline if you are coming from shelter or an SRO.' },
  { href: '#/docs-tracker', title: 'Document deadlines', detail: 'Keep dates on this device.' },
  { href: '#/viewing-checklist', title: 'Viewing checklist', detail: 'What to ask and what to photograph.' },
  { href: '#/after-you-find', title: 'After you find a place', detail: 'Inspection, packet, and move-in notes.' },
  { href: '#/know-your-rights', title: 'Know your rights', detail: 'Source-of-income rules in NYC.' },
  { href: '#/resources', title: 'Resources', detail: 'Food, legal aid, and official city links.' },
]

export function GuidesHubPage() {
  return (
    <article className="lp-hub">
      <p className="lp-kicker">{tx('Free')}</p>
      <h1>{tx('NYC voucher search guides')}</h1>
      <p className="lp-lede">{tx('Self-serve pages for renters doing the apartment hunt themselves. Your worker still decides what applies to your case.')}</p>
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
