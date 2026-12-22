import { SITE_PAGES } from '../src/sitePages.js'

const PAGES = {
  '/privacy': 'privacy',
  '/terms': 'terms',
}

export function policySlug(pathname) {
  const path = String(pathname || '').replace(/\/+$/, '') || '/'
  return PAGES[path] || ''
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export function policyHtml(slug) {
  const page = SITE_PAGES.find((item) => item.slug === slug)
  if (!page) return ''
  const other = slug === 'privacy'
    ? '<a href="/terms">Terms of Service</a>'
    : '<a href="/privacy">Privacy Notice</a>'
  const paragraphs = page.body.split(/\n\n+/).filter(Boolean).map((part) => `<p>${escapeHtml(part)}</p>`).join('\n')
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(page.title)} · LeasePath</title>
  <meta name="theme-color" content="#0B0D12">
  <meta name="description" content="${escapeHtml(page.title)} for LeasePath, a practice guide for people with a New York City housing voucher.">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="canonical" href="https://leasepath.app/${slug}">
  <meta property="og:title" content="${escapeHtml(page.title)} · LeasePath">
  <meta property="og:description" content="${escapeHtml(page.title)} for LeasePath, a practice guide for people with a New York City housing voucher.">
  <meta property="og:url" content="https://leasepath.app/${slug}">
  <meta property="og:image" content="https://leasepath.app/og-ruby-obsidian-1200x630.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(page.title)} · LeasePath">
  <meta name="twitter:description" content="${escapeHtml(page.title)} for LeasePath.">
  <meta name="twitter:image" content="https://leasepath.app/og-ruby-obsidian-1200x630.png">
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebPage","name":"${escapeHtml(page.title)}","url":"https://leasepath.app/${slug}"}</script>
  <style>
    @font-face { font-family: 'Manrope'; font-style: normal; font-weight: 400 800; font-display: swap; src: url('/fonts/manrope-latin.woff2') format('woff2'); }
    @font-face { font-family: 'Space Grotesk'; font-style: normal; font-weight: 400 700; font-display: swap; src: url('/fonts/space-grotesk-latin.woff2') format('woff2'); }
    body { margin: 0; font-family: Manrope, "Segoe UI", sans-serif; color: #FFFFFF; background: #0B0D12; }
    main { max-width: 40rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; }
    h1 { font-family: "Space Grotesk", "Segoe UI", sans-serif; letter-spacing: -0.02em; }
    a { color: #FDA4AF; }
    p { line-height: 1.55; color: #B4BCD0; }
  </style>
</head>
<body>
  <main>
    <p><a href="/">LeasePath</a></p>
    <h1>${escapeHtml(page.title)}</h1>
    ${paragraphs}
    <p>${other}</p>
  </main>
</body>
</html>`
}
