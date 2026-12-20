export const RUBY_PRICE_LABEL = '$19/month'
export const RUBY_MINUTES_PER_MONTH = 30
export const RUBY_WELCOME =
  "Hi, I'm Ruby. I'm an AI apartment hunter from LeasePath, not a person.\n\nI help busy NYC renters hunt for an apartment without spending nights and weekends chasing listings.\n\nTell me your monthly dollar limit and bedroom count. I search listings that fit, then draft a landlord or broker note.\n\nNothing goes out until you tap Approve.\n\nWelcome to LeasePath. Let's find you an apartment.\n\nWhat monthly rent limit and bedroom size should I hunt with?"

export async function rubyFetch(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
    ...options,
  })
  const data = await response.json().catch(() => ({}))
  return { response, data }
}
