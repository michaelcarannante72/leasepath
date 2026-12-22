export const RUBY_CALL_MOBILE_MAX = 1023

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
