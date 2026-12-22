/** One list for the mobile dock and the desktop header nav. Ruby sits right after Home. */
export const NAV_TABS = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'assistant', label: 'Ruby', icon: 'phone', center: true },
  { id: 'pricing', label: 'Pricing', icon: 'card' },
  { id: 'handbook', label: 'Resources', icon: 'steps' },
]

/** The phone dock holds the same four primary destinations, with Ruby highlighted. */
export const DOCK_IDS = ['home', 'assistant', 'pricing', 'handbook']
export const DOCK_TABS = DOCK_IDS.map((id) => NAV_TABS.find((tab) => tab.id === id))
