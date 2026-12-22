import { POSTS } from './blog.js'
import { BOROUGH_GUIDES } from './data/boroughGuides.js'
import { SEARCH_PAGES } from './data/voucherSearches.js'
import { SITE_PAGES } from './sitePages.js'

export const SEO_ORIGIN = 'https://leasepath.app'
export const SEO_IMAGE = `${SEO_ORIGIN}/og-ruby-obsidian-1200x630.png`

const HOME_TITLE = 'Ruby — AI Apartment Hunter ($19/mo)'
const HOME_DESCRIPTION = 'Ruby is an AI apartment hunter for NYC renters. $19/month for 30 live minutes. She searches by budget and bedroom count. You tap Approve before any landlord inquiry goes out.'

const PAGE_SEO = {
  '/': { title: HOME_TITLE, description: HOME_DESCRIPTION, faq: true },
  '/ruby': { title: 'Talk to Ruby · LeasePath', description: 'Start a live video call with Ruby, the AI apartment hunter from LeasePath. She searches NYC listings by budget and bedrooms. Nothing goes to a landlord until you tap Approve.' },
  '/ruby-hub': { title: 'Ruby Hub · Call notes and landlord calls', description: 'See past Ruby video calls, apartments she found, and landlord calls waiting for your Approve tap.' },
  '/pricing': { title: 'Ruby pricing · $19/month · LeasePath', description: 'Ruby is $19/month for 30 live minutes. A 72-hour free trial converts to the monthly plan unless you cancel before it ends.' },
  '/approve': { title: 'Approve queue · LeasePath', description: 'Review landlord drafts and queued calls. Nothing is sent or dialed until you tap Approve.', noindex: true },
  '/handbook': { title: 'NYC renter resources · LeasePath', description: 'Free NYC renter guides, rent tools, and housing assistance links. Always free, no signup needed.', faq: true },
  '/tools': { title: 'Renter tools · LeasePath', description: 'Rent budget calculator, listing scam checker, viewing checklist, and other free LeasePath tools.' },
  '/search': { title: 'Popular voucher searches · LeasePath', description: 'Browse CityFHEPS and NYCHA Section 8 rent limits by borough and bedroom size, with links to public listing searches.' },
  '/steps': { title: 'Apartment hunt steps · LeasePath', description: 'A practical checklist from shopping letter to lease for NYC renters.' },
  '/resources': { title: 'Official housing resources · LeasePath', description: 'Links to official NYC housing pages, food help, and renter resources.' },
  '/plan': { title: 'Save your voucher figures · LeasePath', description: 'Keep the figures from your letter on this phone so Search can compare rents.', noindex: true },
  '/blog': { title: 'LeasePath blog', description: 'Short notes for NYC renters on touring, shopping letters, and asking the right questions.' },
  '/guides': { title: 'NYC borough guides · LeasePath', description: 'Borough guides with HRA office locations, transit notes, and renter tips for the Bronx, Brooklyn, Manhattan, Queens, and Staten Island.', faq: true },
  '/borough-guides': { title: 'NYC borough guides · LeasePath', description: 'Borough guides with HRA office locations, transit notes, and renter tips.', faq: true },
  '/after-you-find': { title: 'After you find an apartment · LeasePath', description: 'What to do after a viewing: paperwork, inspections, and questions to ask before you sign.' },
  '/caseworker-pack': { title: 'Caseworker share pack · LeasePath', description: 'A printable pack you can share with your worker. LeasePath does not decide a housing case.' },
  '/inspection-prep': { title: 'Inspection prep · LeasePath', description: 'A checklist to prepare for an apartment inspection.' },
  '/scam-alerts': { title: 'Rental scam alerts · LeasePath', description: 'Common NYC rental scam red flags and what to do before you send money.' },
  '/moving-help': { title: 'Moving help · LeasePath', description: 'Practical moving notes for NYC renters after a lease is signed.' },
  '/know-your-rights': { title: 'Know your rights · LeasePath', description: 'Plain-language renter rights notes for New York City. A lawyer or agency decides a dispute.' },
  '/landlord-welcome': { title: 'Landlord welcome · LeasePath', description: 'A short welcome for landlords and brokers reviewing a LeasePath inquiry.' },
  '/leasebot': { title: 'Leasebot · LeasePath', description: 'Leasebot notes from LeasePath for NYC renters.' },
  '/sponsor': { title: 'Sponsor LeasePath', description: 'Sponsored placements on LeasePath are labeled. Sponsorship never changes Ruby or Search rankings.' },
  '/listing-check': { title: 'Listing scam checker · LeasePath', description: 'Paste a listing and spot red flags before you send money.' },
  '/docs-tracker': { title: 'Docs deadline tracker · LeasePath', description: 'Track paperwork dates for your apartment hunt on this phone.' },
  '/partners': { title: 'Partner directory · LeasePath', description: 'Community partners and legal help links for NYC renters.' },
  '/rent-calculator': { title: 'Rent budget calculator · LeasePath', description: 'See what monthly rent fits the dollar amount you enter.' },
  '/rent-share': { title: 'Rent budget calculator · LeasePath', description: 'See what monthly rent fits the dollar amount you enter.' },
  '/roadmap': { title: 'Shelter to housing roadmap · LeasePath', description: 'A step-by-step roadmap from shelter toward a lease. Your worker decides the case.' },
  '/shelter-roadmap': { title: 'Shelter to housing roadmap · LeasePath', description: 'A step-by-step roadmap from shelter toward a lease. Your worker decides the case.' },
  '/after-movein': { title: 'Tenant rights after move-in · LeasePath', description: 'Notes on repairs, heat, and who to call after you move in.' },
  '/tenant-rights': { title: 'Tenant rights after move-in · LeasePath', description: 'Notes on repairs, heat, and who to call after you move in.' },
  '/utility-help': { title: 'Utility help · LeasePath', description: 'Where to look for HEAP and other utility help in New York.' },
  '/heap': { title: 'Utility help · LeasePath', description: 'Where to look for HEAP and other utility help in New York.' },
  '/viewing-checklist': { title: 'Viewing checklist · LeasePath', description: 'What to check and ask when you tour an apartment.' },
  '/viewing': { title: 'Viewing checklist · LeasePath', description: 'What to check and ask when you tour an apartment.' },
  '/waitlist': { title: 'Waitlist tracker · LeasePath', description: 'Track housing waitlist dates on this phone.' },
  '/waitlist-tracker': { title: 'Waitlist tracker · LeasePath', description: 'Track housing waitlist dates on this phone.' },
  '/youth': { title: 'Youth and LGBTQ resources · LeasePath', description: 'Housing and support links for youth and LGBTQ renters in NYC.' },
  '/youth-lgbtq': { title: 'Youth and LGBTQ resources · LeasePath', description: 'Housing and support links for youth and LGBTQ renters in NYC.' },
  '/install': { title: 'Install LeasePath', description: 'Add LeasePath to your home screen and share the app.' },
  '/share': { title: 'Share LeasePath', description: 'Add LeasePath to your home screen and share the app.' },
  '/install-and-share': { title: 'Install and share LeasePath', description: 'Add LeasePath to your home screen and share the app.' },
  '/match-alerts': { title: 'Match alerts · LeasePath', description: 'Get a note when a saved search has a new match. Preferences stay on this phone unless you sign in.' },
  '/income-check': { title: 'Income pre-screen · LeasePath', description: 'Compare household income figures you enter with published charts. Your worker decides the case.' },
  '/income-prescreen': { title: 'Income pre-screen · LeasePath', description: 'Compare household income figures you enter with published charts. Your worker decides the case.' },
  '/list-unit': { title: 'List a unit · LeasePath', description: 'Landlords and brokers can submit a unit for review. Nothing is public until LeasePath reviews it.' },
  '/voucher-ready': { title: 'Voucher-ready units · LeasePath', description: 'Reviewed units listed for renters. Confirm every apartment with the landlord and your worker.' },
  '/listings-admin': { title: 'Listings admin · LeasePath', description: 'Private listing review.', noindex: true },
  '/edit-listing': { title: 'Edit listing · LeasePath', description: 'Private listing edit link.', noindex: true },
  '/privacy': { title: 'Privacy Notice · LeasePath', description: 'What LeasePath stores, which cookies run the app, and how voucher program answers stay on the phone.' },
  '/terms': { title: 'Terms of Service · LeasePath', description: 'Terms of Service for leasepath.app. LeasePath is a practice guide, not a city agency or broker.' },
}

const PRIVATE_PREFIXES = ['/listings-admin', '/edit-listing', '/approve', '/plan']

export function normalizePath(pathname) {
  const raw = String(pathname || '/').split('?')[0].split('#')[0]
  const trimmed = raw.replace(/\/+$/, '') || '/'
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`
}

function page(path, title, description, extra = {}) {
  return {
    path,
    title,
    description,
    canonical: `${SEO_ORIGIN}${path === '/' ? '/' : path}`,
    image: SEO_IMAGE,
    noindex: extra.noindex === true,
    faq: extra.faq === true,
  }
}

export function seoForPath(pathname) {
  const path = normalizePath(pathname)
  if (PAGE_SEO[path]) return page(path, PAGE_SEO[path].title, PAGE_SEO[path].description, PAGE_SEO[path])
  const post = path.match(/^\/blog\/([a-z0-9-]+)$/)
  if (post) {
    const row = POSTS.find((item) => item.slug === post[1])
    if (row) return page(path, `${row.title} · LeasePath`, row.excerpt)
  }
  const guide = path.match(/^\/guides\/([a-z0-9-]+)$/)
  if (guide && BOROUGH_GUIDES[guide[1]]) {
    const row = BOROUGH_GUIDES[guide[1]]
    return page(path, `${row.name} renter guide · LeasePath`, `Office locations, transit notes, and renter tips for ${row.the || row.name}.`, { faq: true })
  }
  const info = path.match(/^\/info\/([a-z0-9-]+)$/)
  if (info) {
    const row = SITE_PAGES.find((item) => item.slug === info[1])
    if (row) return page(path, `${row.title} · LeasePath`, `${row.title} for LeasePath.`)
  }
  const search = SEARCH_PAGES.find((item) => item.path === path)
  if (search) return page(path, search.title, search.description)
  return null
}

export function isSpaPath(pathname) {
  const path = normalizePath(pathname)
  if (path === '/') return true
  if (seoForPath(path)) return true
  if (path.startsWith('/listing/')) return true
  return false
}

export function sitemapPaths() {
  const paths = new Set([
    '/',
    '/privacy',
    '/terms',
    '/search',
    ...SEARCH_PAGES.map((item) => item.path),
  ])
  for (const [path, meta] of Object.entries(PAGE_SEO)) {
    if (meta.noindex) continue
    if (PRIVATE_PREFIXES.includes(path)) continue
    paths.add(path)
  }
  for (const post of POSTS) paths.add(`/blog/${post.slug}`)
  for (const slug of Object.keys(BOROUGH_GUIDES)) paths.add(`/guides/${slug}`)
  for (const row of SITE_PAGES) {
    if (row.slug === 'privacy' || row.slug === 'terms') continue
    paths.add(`/info/${row.slug}`)
  }
  return [...paths]
}

export function robotsTxt() {
  return 'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: https://leasepath.app/sitemap.xml\n'
}

export function sitemapXml(origin = SEO_ORIGIN) {
  const urls = sitemapPaths().map((path) => `  <url><loc>${origin}${path === '/' ? '/' : path}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

const FAQ = [
  {
    q: 'What is Ruby?',
    a: 'Ruby is an AI apartment hunter from LeasePath. She is not a person, not a broker, and not a government agency. She searches NYC listings by monthly budget and bedroom count.',
  },
  {
    q: 'Does Ruby contact a landlord without me?',
    a: 'No. Drafts and landlord calls wait in Approve. Nothing is sent or dialed until the renter taps Approve.',
  },
  {
    q: 'Is LeasePath a city agency?',
    a: 'No. LeasePath is a renter tool. A worker, landlord, or agency decides a housing case.',
  },
]

export function jsonLdForPath(pathname) {
  const seo = seoForPath(pathname) || seoForPath('/')
  const graph = [
    {
      '@type': 'Organization',
      name: 'LeasePath',
      url: SEO_ORIGIN,
      logo: `${SEO_ORIGIN}/icons/icon-512.png`,
    },
    {
      '@type': 'WebSite',
      name: 'LeasePath',
      url: SEO_ORIGIN,
    },
    {
      '@type': 'SoftwareApplication',
      name: 'Ruby',
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'Web',
      offers: { '@type': 'Offer', price: '19.00', priceCurrency: 'USD' },
      description: HOME_DESCRIPTION,
      url: `${SEO_ORIGIN}/ruby`,
    },
  ]
  if (seo.faq) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: FAQ.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    })
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}

export function applyClientSeo(pathname, doc = document) {
  const seo = seoForPath(pathname) || seoForPath('/')
  doc.title = seo.title
  const setMeta = (selector, attr, value) => {
    let node = doc.querySelector(selector)
    if (!node) {
      node = doc.createElement(selector.startsWith('link') ? 'link' : 'meta')
      if (selector.includes('canonical')) node.setAttribute('rel', 'canonical')
      else if (selector.includes('property=')) node.setAttribute('property', selector.match(/property="([^"]+)"/)[1])
      else if (selector.includes('name=')) node.setAttribute('name', selector.match(/name="([^"]+)"/)[1])
      doc.head.appendChild(node)
    }
    node.setAttribute(attr, value)
  }
  setMeta('meta[name="description"]', 'content', seo.description)
  setMeta('link[rel="canonical"]', 'href', seo.canonical)
  setMeta('meta[property="og:title"]', 'content', seo.title)
  setMeta('meta[property="og:description"]', 'content', seo.description)
  setMeta('meta[property="og:url"]', 'content', seo.canonical)
  setMeta('meta[property="og:image"]', 'content', seo.image)
  setMeta('meta[name="twitter:card"]', 'content', 'summary_large_image')
  setMeta('meta[name="twitter:title"]', 'content', seo.title)
  setMeta('meta[name="twitter:description"]', 'content', seo.description)
  setMeta('meta[name="twitter:image"]', 'content', seo.image)
  setMeta('meta[name="robots"]', 'content', seo.noindex ? 'noindex, nofollow' : 'index, follow')
}
