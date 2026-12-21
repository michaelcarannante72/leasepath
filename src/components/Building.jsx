const PALETTES = [
  ['#E11D48', '#BE123C', '#FDA4AF', '#181C28'],
  ['#12151E', '#181C28', '#B4BCD0', '#242B3D'],
  ['#BE123C', '#9F1239', '#FB7185', '#181C28'],
  ['#181C28', '#12151E', '#B4BCD0', '#E11D48'],
  ['#9F1239', '#881337', '#FDA4AF', '#181C28'],
  ['#242B3D', '#12151E', '#FFFFFF', '#181C28'],
]

export function Building({ tone = 0 }) {
  const [wall, trim, glass, step] = PALETTES[tone % PALETTES.length]
  return (
    <svg className="facade" viewBox="0 0 320 200" aria-hidden="true">
      <rect width="320" height="200" fill="#0B0D12" />
      <rect x="36" y="28" width="248" height="172" fill={wall} />
      <rect x="48" y="40" width="52" height="40" fill={glass} />
      <rect x="134" y="40" width="52" height="40" fill={glass} />
      <rect x="220" y="40" width="52" height="40" fill={glass} />
      <rect x="48" y="96" width="52" height="40" fill={glass} />
      <rect x="220" y="96" width="52" height="40" fill={glass} />
      <rect x="128" y="108" width="64" height="72" fill={trim} />
      <rect x="154" y="140" width="10" height="10" rx="5" fill={step} />
      <rect x="78" y="164" width="164" height="8" fill={step} />
      <rect x="64" y="174" width="192" height="8" fill={step} />
      <rect x="50" y="184" width="220" height="8" fill={step} />
      <rect x="36" y="24" width="248" height="10" fill={trim} />
    </svg>
  )
}
