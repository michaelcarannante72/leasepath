/** One list for the mobile dock and the desktop header nav. Ruby sits right after Home. */
export const NAV_TABS = [
  { id: 'home', label: 'Home', icon: 'search' },
  { id: 'assistant', label: 'Ruby', icon: 'spark', center: true },
  { id: 'pricing', label: 'Pricing', icon: 'card' },
  { id: 'tools', label: 'Tools', icon: 'heart' },
  { id: 'handbook', label: 'Vouchers', icon: 'steps' },
  { id: 'plan', label: 'My search', icon: 'card' },
]

/** The phone dock holds five: two tabs, Ruby in the center, two tabs. */
export const DOCK_IDS = ['home', 'tools', 'assistant', 'pricing', 'handbook']
export const DOCK_TABS = DOCK_IDS.map((id) => NAV_TABS.find((tab) => tab.id === id))
