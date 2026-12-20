/** One list for the mobile dock and the desktop header nav. Ruby sits in the middle. */
export const NAV_TABS = [
  { id: 'home', label: 'Home', icon: 'search' },
  { id: 'handbook', label: 'Guides', icon: 'steps' },
  { id: 'tools', label: 'Tools', icon: 'heart' },
  { id: 'assistant', label: 'Ruby', icon: 'spark', center: true },
  { id: 'pricing', label: 'Pricing', icon: 'card' },
  { id: 'plan', label: 'My voucher', icon: 'card' },
]

/** The phone dock holds five: two tabs, Ruby in the center, two tabs. */
export const DOCK_IDS = ['home', 'handbook', 'assistant', 'tools', 'pricing']
export const DOCK_TABS = DOCK_IDS.map((id) => NAV_TABS.find((tab) => tab.id === id))
