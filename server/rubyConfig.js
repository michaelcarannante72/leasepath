/** Configurable Ruby product copy and caps. Tune with Worker vars before launch. */

export const DEFAULT_PRICE_LABEL = '$19/month'
export const DEFAULT_MINUTES_PER_MONTH = 30
export const NUANCE_API = 'https://api.nuancelabs.ai'
export const NUANCE_PERSONA_ID = 'mira'
export const FROM_EMAIL_DEFAULT = 'ruby@leasepath.app'
export const LEASEPATH_FROM_DOMAIN = 'leasepath.app'

export const RUBY_WELCOME =
  "Hi, I'm Ruby. I'm an AI apartment hunter from LeasePath, not a person.\n\nI help busy NYC renters hunt for an apartment without spending nights and weekends chasing listings.\n\nTell me your monthly dollar limit and bedroom count. I search listings that fit, then draft a landlord or broker note.\n\nNothing goes out until you tap Approve.\n\nWelcome to LeasePath. Let's find you an apartment.\n\nWhat monthly rent limit and bedroom size should I hunt with?"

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

export const RUBY_TRIAL_MINUTES = 5
export const RUBY_TRIAL_DAYS = 3

export function rubyTrialSecondsCap() {
  return RUBY_TRIAL_MINUTES * 60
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

export function callMode(env = {}) {
  const requested = String(env.TWILIO_CALL_MODE || 'test').trim().toLowerCase()
  const phone = String(env.TWILIO_PHONE_NUMBER || '').trim()
  const token = String(env.TWILIO_AUTH_TOKEN || '').trim()
  const account = String(env.TWILIO_ACCOUNT_SID || '').trim()
  if (requested === 'live' && phone && token && account) return 'live'
  return 'test'
}

export function nuanceConfigured(env = {}) {
  return Boolean(String(env.NUANCE_API_KEY || '').trim())
}

export function nuancePersonaId(env = {}) {
  const value = String(env.NUANCE_PERSONA_ID || NUANCE_PERSONA_ID).trim().toLowerCase()
  return value || NUANCE_PERSONA_ID
}

export function rubyCompEmails(env = {}) {
  return String(env.RUBY_COMP_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}

export function isRubyCompEmail(email, env = {}) {
  const needle = String(email || '').trim().toLowerCase()
  if (!needle) return false
  return rubyCompEmails(env).includes(needle)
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
    callMode: callMode(env),
    fromEmail: rubyFromEmail(env),
  }
}
