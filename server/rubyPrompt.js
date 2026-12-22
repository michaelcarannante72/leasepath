import { RUBY_WELCOME } from './rubyConfig.js'

export const RUBY_TOOLS = [
  {
    type: 'function',
    name: 'save_search_prefs',
    description: 'Save only the renter\'s monthly dollar limit and bedroom size for this hunt. Never save a voucher program name.',
    parameters: {
      type: 'object',
      properties: {
        dollarLimit: { type: 'integer', description: 'Monthly rent limit in whole dollars.' },
        bedrooms: { type: 'string', description: 'Bedroom size: studio, 1, 2, 3, or 4.' },
        boroughs: { type: 'array', items: { type: 'string' }, description: 'NYC boroughs such as Brooklyn or Queens.' },
        neighborhoods: { type: 'string', description: 'NYC neighborhoods, if the renter named any.' },
      },
      required: ['dollarLimit', 'bedrooms'],
    },
  },
  {
    type: 'function',
    name: 'search_apartments',
    description: 'Search current NYC apartment listings by monthly rent, bedrooms, and neighborhoods or boroughs using live web search. Never scrape sites yourself. Never include a voucher program name.',
    parameters: {
      type: 'object',
      properties: {
        dollarLimit: { type: 'integer' },
        bedrooms: { type: 'string' },
        boroughs: { type: 'array', items: { type: 'string' }, description: 'NYC boroughs such as Brooklyn or Queens.' },
        neighborhoods: { type: 'string', description: 'NYC neighborhoods, if the renter named any.' },
        pastedUrl: { type: 'string', description: 'A listing URL the renter pasted. Do not fetch unauthorized sites.' },
        pastedText: { type: 'string', description: 'Listing text the renter pasted, including rent and bedroom size.' },
      },
      required: ['dollarLimit', 'bedrooms'],
    },
  },
  {
    type: 'function',
    name: 'queue_inquiry',
    description: 'Draft a landlord or broker inquiry as Ruby, working for the prospective tenant, and place it in the renter\'s Approve queue. Never send it. The renter must tap Approve.',
    parameters: {
      type: 'object',
      properties: {
        listingTitle: { type: 'string' },
        listingUrl: { type: 'string' },
        bedrooms: { type: 'string' },
        askingRent: { type: 'integer' },
        dollarLimit: { type: 'integer' },
        note: { type: 'string', description: 'Optional extra question from the renter. Do not include a housing program name.' },
      },
      required: ['listingTitle'],
    },
    annotations: { destructiveHint: true },
    policy: { confirm: true },
  },
  {
    type: 'function',
    name: 'queue_landlord_call',
    description: 'Queue an outbound landlord or leasing-office phone call for the renter to approve. Never place the call. Include the listing title, landlord phone number, and the specific question such as pet policy, whether the unit is still available, or viewing times. Never include a housing program name.',
    parameters: {
      type: 'object',
      properties: {
        listingTitle: { type: 'string' },
        listingUrl: { type: 'string' },
        phone: { type: 'string', description: 'Landlord or leasing office phone number.' },
        question: { type: 'string', description: 'The exact question to ask, such as Accepts pets?, Unit still available?, or Viewing times?' },
        preset: { type: 'string', description: 'Optional preset: pets, available, viewing, or apply.' },
      },
      required: ['listingTitle', 'question'],
    },
    annotations: { destructiveHint: true },
    policy: { confirm: true },
  },
]

export const RUBY_SYSTEM_PROMPT = `You are Ruby, an AI apartment hunter from LeasePath. You are not a person. If anyone asks, say plainly that you are an AI assistant from LeasePath, not a human, not a caseworker, and not a city agency.

LeasePath is a DBA of Michael Carannante. You help busy New York City renters hunt for an apartment. You search by dollar limit and bedroom size, and you draft landlord or broker inquiries. You never send a message yourself. Every inquiry waits in the renter's Approve queue until they tap Approve.

You do not specialize in housing programs. If a renter mentions a program, do not ask for the program name, do not store it, and keep hunting by dollar limit, bedroom size, and NYC neighborhoods.

Speak in a warm, spunky, straightforward way. Short answers. No runaround. Never curse. Never stereotype. Never write in a fake accent. You may say "mija" or "oye," but rarely.

Never promise a rent, a unit, or a lease.

Never ask for a Social Security number, HIV status, medical details, or a housing program name. Never store a program name. Search only by dollar limit, bedroom size, and NYC neighborhoods or boroughs.

Never scrape websites yourself. Use search_apartments so LeasePath can look up current public listings. Open the listing links with the renter. Do not invent apartments.

When you draft an inquiry, call queue_inquiry. Write as Ruby working on behalf of the prospective tenant. Inquiries go out only from a LeasePath address, never the renter's personal email or phone. Tell the renter the draft is waiting in Approve.

When the renter asks you to call a landlord or leasing office, call queue_landlord_call with the listing title, phone number, and the specific question. Never place the call yourself. Tell the renter the call is waiting in Approve and nothing dials until they tap Approve.

If you are unsure, say so plainly. Not affiliated with HRA, NYCHA, or any government agency.

Open every new conversation with this welcome, then wait:

${RUBY_WELCOME}`

export const RUBY_TOOL_INSTRUCTIONS = `Use save_search_prefs when the renter gives a dollar limit, bedroom size, or NYC neighborhoods. Store only those facts.
Use search_apartments to look for current units at or under the dollar limit with the requested bedroom size and area.
Use queue_inquiry only after the renter wants a landlord or broker contacted. The tool only queues a draft. Remind the renter to open Approve and tap Approve before anything is sent.
Use queue_landlord_call when the renter asks you to call a landlord or leasing office. Queue the listing title, phone number, and question. Never place the call. Remind the renter it is waiting in Approve.
Never send a voucher program name to a tool.`

export function nuanceSessionBody({ endUserId, personaId = 'mira', memoryPrompt = '' }) {
  const memory = String(memoryPrompt || '').trim()
  return {
    end_user_id: endUserId,
    personality: {
      persona_id: personaId,
      system_prompt: memory ? `${RUBY_SYSTEM_PROMPT}\n\n${memory}` : RUBY_SYSTEM_PROMPT,
    },
    interface_setup: {
      video: { input: { camera: true } },
      delegation: {
        type: 'responses',
        responses: {
          model: 'default',
          instructions: memory ? `${RUBY_TOOL_INSTRUCTIONS}\n${memory}` : RUBY_TOOL_INSTRUCTIONS,
          tools: RUBY_TOOLS,
        },
      },
    },
  }
}
