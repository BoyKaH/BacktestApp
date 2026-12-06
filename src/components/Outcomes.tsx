// Répartition des issues : gagnants (vert), perdants (vermillon), BE (ocre).
// Toujours écrite en chiffres ; la barre n'est qu'un repère visuel en plus.
export function OutcomeCounts({ win, loss, be, labels = ['W', 'L', 'BE'] }: {
  win: number; loss: number; be: number; labels?: [string, string, string]
}) {
  return (
    <span className="mix-n">
      <span className="pos">{win}&nbsp;{labels[0]}</span>
      {' · '}<span className="neg">{loss}&nbsp;{labels[1]}</span>
      {be > 0 && <>{' · '}<span className="be">{be}&nbsp;{labels[2]}</span></>}
    </span>
  )
}

export function OutcomeBar({ win, loss, be }: { win: number; loss: number; be: number }) {
  const n = win + loss + be
  if (n === 0) return <span className="mix-bar empty" aria-hidden="true" />
  return (
    <span className="mix-bar" aria-hidden="true">
      {win > 0 && <span className="pos-bg" style={{ flexGrow: win }} />}
      {loss > 0 && <span className="neg-bg" style={{ flexGrow: loss }} />}
      {be > 0 && <span className="be-bg" style={{ flexGrow: be }} />}
    </span>
  )
}
