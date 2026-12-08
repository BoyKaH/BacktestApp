import { useRef, useState, type KeyboardEvent } from 'react'
import type { CustomValue, Field } from '../lib/types'
import { colOf, inGrid, isGrouped, rowOf, splitTag, withTag } from '../lib/grid'
import { tagsOf, useLists } from '../lib/lists'

// Options du type « Daily — FVG » : affichées en grille, une ligne par timeframe.
export { isGrouped }

// Boutons « pastilles » : un clic suffit, plus rapide qu'une liste déroulante.
// Clavier : Tab entre les groupes, flèches entre les pastilles, Espace pour cocher,
// et des touches directes (shortcuts) quand le groupe a le focus.
export function Chips({ options, value, onChange, multiple, exclusive = [], shortcuts, numbered, tags = [] }: {
  options: string[]
  value: string | string[] | null
  onChange: (v: string | string[] | null) => void
  multiple?: boolean
  exclusive?: string[]
  shortcuts?: Record<string, string>   // touche → option
  numbered?: boolean                   // sans lettres définies : 1 à 9 pour les 9 premières options
  tags?: string[]                      // sens accolés (ex. Bullish / Bearish) : chaque clic passe au sens suivant, puis décoche
}) {
  const raw = Array.isArray(value) ? value : value ? [value] : []
  const tagged = (o: string) => tags.length > 0 && !exclusive.includes(o)
  // Valeurs saisies ramenées à leur option (sans le sens), et sens de chaque option cochée.
  const tagOf = new Map(raw.map(x => { const [b, t] = splitTag(x, tags); return [b, t] as const }))
  const selected = [...tagOf.keys()]
  const [focused, setFocused] = useState<string | null>(null)
  // Grille : un chiffre choisit la ligne, le suivant la colonne.
  const [row, setRow] = useState<number | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const tabStop = focused && options.includes(focused) ? focused : selected.find(o => options.includes(o)) ?? options[0]
  // Jusqu'à 9 options hors matrice : les chiffres 1 à 9 cochent directement.
  const digits = numbered && !shortcuts && !isGrouped(options) && options.length <= 9
  const keyOf = (o: string) => digits ? String(options.indexOf(o) + 1) : shortcuts && Object.keys(shortcuts).find(k => shortcuts[k] === o)

  function toggle(o: string) {
    if (tagged(o)) {
      // Pas coché → 1er sens → sens suivant → … → décoché.
      const cur = tagOf.get(o)
      const i = selected.includes(o) ? (cur ? tags.indexOf(cur) : -1) : -2
      const next = i === -2 ? tags[0] : tags[i + 1]
      const others = raw.filter(x => splitTag(x, tags)[0] !== o)
      if (!multiple) return onChange(next ? withTag(o, next) : null)
      if (!next) return onChange(others)
      return onChange([...others.filter(x => !exclusive.includes(x)), withTag(o, next)])
    }
    if (!multiple) return onChange(selected.includes(o) ? null : o)
    if (selected.includes(o)) return onChange(raw.filter(x => x !== o))
    if (exclusive.includes(o)) return onChange([o])
    onChange([...raw.filter(x => !exclusive.includes(x)), o])
  }

  function focusAt(i: number) {
    const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button.chip') ?? [])]
    if (!buttons.length) return
    buttons[(i + buttons.length) % buttons.length].focus()
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button.chip') ?? [])]
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (i < 0) return
    const move: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    const here = buttons[i]
    const grid = here.dataset.r !== undefined
    if (grid && /^[1-9]$/.test(e.key)) {
      e.preventDefault()
      const k = Number(e.key) - 1
      if (row === null) {
        const first = buttons.find(b => Number(b.dataset.r) === k)
        if (first) { setRow(k); first.focus() }
      } else {
        const hit = buttons.find(b => Number(b.dataset.r) === row && Number(b.dataset.c) === k)
        if (hit) { hit.focus(); hit.click() }
        setRow(null)
      }
      return
    }
    if (grid && row !== null) {
      setRow(null)
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return }
    }
    if (grid && (e.key in move || e.key === 'Home' || e.key === 'End')) {
      // Matrice : gauche/droite parcourent la ligne, haut/bas gardent la colonne.
      e.preventDefault()
      const at = (b: HTMLButtonElement) => ({ r: Number(b.dataset.r), c: Number(b.dataset.c) })
      const me = at(here)
      const cells = buttons.map(b => ({ b, ...at(b) }))
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') {
        const row = cells.filter(x => x.r === me.r).sort((a, b) => a.c - b.c)
        const k = row.findIndex(x => x.b === here)
        const to = e.key === 'Home' ? 0 : e.key === 'End' ? row.length - 1 : Math.min(row.length - 1, Math.max(0, k + move[e.key]))
        row[to].b.focus()
      } else {
        const rows = [...new Set(cells.map(x => x.r))].sort((a, b) => a - b)
        const nextRow = rows[rows.indexOf(me.r) + move[e.key]]
        if (nextRow === undefined) return
        const near = cells.filter(x => x.r === nextRow).sort((a, b) => Math.abs(a.c - me.c) - Math.abs(b.c - me.c))
        near[0].b.focus()
      }
    }
    else if (e.key in move) { e.preventDefault(); focusAt(i + move[e.key]) }
    else if (e.key === 'Home') { e.preventDefault(); focusAt(0) }
    else if (e.key === 'End') { e.preventDefault(); focusAt(buttons.length - 1) }
    else if (digits && /^[1-9]$/.test(e.key)) {
      const o = options[Number(e.key) - 1]
      if (!o) return
      e.preventDefault()
      toggle(o)
      focusAt(options.indexOf(o))
    }
    else if (shortcuts && e.key.length === 1) {
      const o = shortcuts[e.key.toLowerCase()]
      if (!o) return
      e.preventDefault()
      toggle(o)
      focusAt(options.indexOf(o))
    }
  }

  const chip = (o: string, text = o, pos?: { r: number; c: number }) => {
    const k = keyOf(o) || (pos && row === pos.r && pos.c < 9 ? String(pos.c + 1) : undefined)
    const t = selected.includes(o) ? tagOf.get(o) ?? null : null
    const sens = t ? ' ' + t.toLowerCase() : ''
    return (
      <button type="button" key={o} className={'chip' + (selected.includes(o) ? ' on' : '') + (t ? ' tagged tag-' + tags.indexOf(t) : '')} aria-pressed={selected.includes(o)}
        tabIndex={o === tabStop ? 0 : -1} aria-label={text === o && !t ? undefined : withTag(o, t)} aria-keyshortcuts={k ? k.toUpperCase() : undefined}
        title={tagged(o) ? `Clic : ${tags.join(' → ')} → décoché` : undefined}
        data-r={pos?.r} data-c={pos?.c} data-sens={sens.trim() || undefined} onFocus={() => setFocused(o)} onClick={() => toggle(o)}>
        {text}{t && <span className="chip-tag">{t}</span>}{k && <kbd aria-hidden="true">{k.toUpperCase()}</kbd>}
      </button>
    )
  }

  if (isGrouped(options)) {
    const groups = new Map<string, string[]>()
    for (const o of options.filter(inGrid)) groups.set(rowOf(o), [...(groups.get(rowOf(o)) ?? []), o])
    const rest = options.filter(o => !inGrid(o))
    const tail = colOf
    // Matrice : une ligne par préfixe (timeframe), une colonne par suffixe (type),
    // dans l'ordre de première apparition. Une même option tombe toujours dans la même colonne.
    const cols: string[] = []
    for (const opts of groups.values()) for (const o of opts) if (!cols.includes(tail(o))) cols.push(tail(o))
    // ordre de focus = ordre d'affichage
    return (
      <div className="chip-matrix" ref={ref} onKeyDown={onKeyDown}
        onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setRow(null) }}
        style={{ gridTemplateColumns: `max-content repeat(${cols.length}, max-content)` }}>
        {[...groups].map(([g, opts], i) => (
          <div key={g} className="chip-mrow" role="presentation">
            <span className="chip-row-label" aria-hidden="true" style={{ gridRow: i + 1, gridColumn: 1 }}>{i < 9 && <kbd>{i + 1}</kbd>}{g}</span>
            {opts.map(o => <span key={o} className="chip-cell" style={{ gridRow: i + 1, gridColumn: cols.indexOf(tail(o)) + 2 }}>{chip(o, tail(o), { r: i, c: cols.indexOf(tail(o)) })}</span>)}
          </div>
        ))}
        {rest.length > 0 && (
          <div className="chip-mrow" role="presentation">
            <span className="chip-row-label" aria-hidden="true" style={{ gridRow: groups.size + 1, gridColumn: 1 }}>{groups.size < 9 && <kbd>{groups.size + 1}</kbd>}Autres</span>
            <div className="chips" style={{ gridRow: groups.size + 1, gridColumn: '2 / -1' }}>{rest.map((o, c) => chip(o, o, { r: groups.size, c }))}</div>
          </div>
        )}
      </div>
    )
  }

  return <div className="chips" ref={ref} onKeyDown={onKeyDown}>{options.map(o => chip(o))}</div>
}

export function ValueInput({ field, value, onChange, labelId }: { field: Field; value: CustomValue | undefined; onChange: (v: CustomValue) => void; labelId?: string }) {
  const tags = tagsOf(useLists(), field.id)
  switch (field.type) {
    case 'checkbox':
      return <Chips numbered options={['Oui', 'Non']} value={value === true ? 'Oui' : value === false ? 'Non' : null}
        onChange={v => onChange(v === 'Oui' ? true : v === 'Non' ? false : null)} />
    case 'number':
      return <input type="number" step="any" aria-labelledby={labelId} value={typeof value === 'number' ? value : ''} onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))} />
    case 'text':
      return <input aria-labelledby={labelId} value={typeof value === 'string' ? value : ''} onChange={e => onChange(e.target.value || null)} />
    case 'select':
      return <Chips numbered tags={tags} options={field.options} value={typeof value === 'string' ? value : null} onChange={v => onChange(v as string | null)} />
    case 'multiselect':
      return <Chips numbered multiple tags={tags} options={field.options} exclusive={field.exclusive}
        value={Array.isArray(value) ? value : []} onChange={v => onChange(Array.isArray(v) && v.length ? v : null)} />
  }
}

export function formatValue(field: Field, v: CustomValue | undefined): string {
  if (v === null || v === undefined || v === '') return ''
  if (field.type === 'checkbox') return v ? 'Oui' : 'Non'
  if (Array.isArray(v)) return v.join(', ')
  return String(v)
}

export function isEmpty(v: CustomValue | undefined) {
  return v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0)
}
