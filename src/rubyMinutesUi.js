import { tx } from './i18nAuto.js'

export function remainingMinutesLabel(status) {
  const remaining = Math.max(0, Math.floor(Number(status?.remainingSeconds) || 0))
  const bonus = Math.max(0, Math.floor(Number(status?.bonusSeconds) || 0))
  const baseLeft = Math.max(0, remaining - bonus)
  const baseMin = Math.floor(baseLeft / 60)
  const bonusMin = Math.floor(bonus / 60)
  const totalMin = Math.floor(remaining / 60)
  if (bonusMin > 0) {
    return tx('{total} min left · {base} base + {bonus} bonus', { total: totalMin, base: baseMin, bonus: bonusMin })
  }
  return tx('{total} min left', { total: totalMin })
}
