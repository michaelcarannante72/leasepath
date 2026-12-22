export const RUBY_CALL_MOBILE_MAX = 1023
export const RUBY_SHEET_SNAPS = ['peek', 'half', 'expanded']

export function rubyCallIsConnectingOrLive(phase) {
  return phase === 'connecting' || phase === 'live'
}

export function rubyCallUsesFullscreen({
  phase,
  viewportWidth = 390,
  desktopFullscreen = false,
} = {}) {
  if (!rubyCallIsConnectingOrLive(phase)) return false
  if (Number(viewportWidth) <= RUBY_CALL_MOBILE_MAX) return true
  return Boolean(desktopFullscreen)
}

export function rubyCallHidesChrome(options) {
  return rubyCallUsesFullscreen(options)
}

export function rubyListingsPillLabel(count) {
  const n = Number(count) || 0
  if (n <= 0) return ''
  return `${n} apartment${n === 1 ? '' : 's'} found · View`
}

export function rubyCallStatusLabel(phase) {
  if (phase === 'connecting') return 'Connecting'
  if (phase === 'live') return 'Live'
  if (phase === 'ended') return 'Call ended'
  return 'Ready'
}

export function nextRubySheetSnap(current, direction = 1) {
  const index = Math.max(0, RUBY_SHEET_SNAPS.indexOf(current))
  const next = Math.min(RUBY_SHEET_SNAPS.length - 1, Math.max(0, index + direction))
  return RUBY_SHEET_SNAPS[next]
}

export function rubySheetCollapsesVideo(snap) {
  return snap === 'half' || snap === 'expanded'
}
