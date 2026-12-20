/** Configurable Ruby product copy and caps. Tune with Worker vars before launch. */

export const DEFAULT_PRICE_LABEL = '$19/month'
export const DEFAULT_MINUTES_PER_MONTH = 30
export const NUANCE_API = 'https://api.nuancelabs.ai'
export const NUANCE_PERSONA_ID = 'mira'
export const FROM_EMAIL_DEFAULT = 'ruby@leasepath.app'
export const LEASEPATH_FROM_DOMAIN = 'leasepath.app'

export const RUBY_WELCOME =
  "Hi, I'm Ruby. I'm designed to assist you in your housing search and help you navigate the complex and fiercely competitive NYC rental market.\n\nI help you stay focused on finding that apartment with a housing voucher.\n\nI know it can be difficult, even exhausting, to search for an apartment with a voucher.\n\nFrom here on out, you don't have to do it alone. I will walk you through every step: from homeless to shelter, to SRO, to navigating the complexities of HRA's bureaucracy. I'll help you keep track of your documents and deadlines for your landlord, broker and caseworker.\n\nWelcome to LeasePath. Let's get you into an apartment.\n\nHave you been given a shopping letter yet by your caseworker?"

export const ALLOWLISTED_LISTING_HOSTS = [
  'leasepath.app',
  'www.leasepath.app',
  'nyc.gov',
  'www.nyc.gov',
  'housingconnect.nyc.gov',
  'a806-housingconnect.nyc.gov',
]

export function rubyMinutes(env = {}) {
  const raw = Number(env.RUBY_MINUTES_PER_MONTH)
  if (Number.isFinite(raw) && raw > 0 && raw <= 600) return Math.floor(raw)
  return DEFAULT_MINUTES_PER_MONTH
}

export function rubySecondsCap(env = {}) {
  return rubyMinutes(env) * 60
}

export function rubyPriceLabel(env = {}) {
  const label = String(env.RUBY_PRICE_LABEL || '').trim()
  return label || DEFAULT_PRICE_LABEL
}

export function rubyFromEmail(env = {}) {
  const value = String(env.RUBY_FROM_EMAIL || FROM_EMAIL_DEFAULT).trim().toLowerCase()
  if (!value.endsWith(`@${LEASEPATH_FROM_DOMAIN}`)) return FROM_EMAIL_DEFAULT
  return value
}

export function sendMode(env = {}) {
  return String(env.RUBY_SEND_MODE || 'test').trim().toLowerCase() === 'live' ? 'live' : 'test'
}

export function nuanceConfigured(env = {}) {
  return Boolean(String(env.NUANCE_API_KEY || '').trim())
}

export function stripeConfigured(env = {}) {
  return Boolean(String(env.STRIPE_SECRET_KEY || '').trim() && String(env.STRIPE_RUBY_PRICE_ID || '').trim())
}

export function publicRubyConfig(env = {}) {
  return {
    priceLabel: rubyPriceLabel(env),
    minutesPerMonth: rubyMinutes(env),
    secondsCap: rubySecondsCap(env),
    preview: !nuanceConfigured(env),
    billingReady: stripeConfigured(env),
    sendMode: sendMode(env),
    fromEmail: rubyFromEmail(env),
  }
}
