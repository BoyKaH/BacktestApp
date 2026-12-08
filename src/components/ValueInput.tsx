import { useRef, useState, type KeyboardEvent } from 'react'
import type { CustomValue, Field } from '../lib/types'
import { colOf, inGrid, isGrouped, rowOf, splitTag, TAG_SEP, withTag } from '../lib/grid'
import { tagsOf, useLists } from '../lib/lists'

// Options du type « Daily — FVG » : affichées en grille, une ligne par timeframe.
export { isGrouped }

// Abréviation d'une précision, assez longue pour la distinguer des autres (Bullish → Bu, Bearish → Be).
export function short(tag: string, all: string[]) {
  const head = (t: string, n: number) => t.slice(0, n).toLowerCase()
  let n = 2
  while (n < tag.length && all.some(o => o !== tag && head(o, n) === head(tag, n))) n++
  return tag.slice(0, n)
}

// Sur un trade short, la précision baissière vient au premier clic (haussière sur un long).
// Les autres listes de précisions gardent leur ordre.
const BULL = /^(bull|haussi|long|achat|buy)/i, BEAR = /^(bear|baissi|short|vente|sell)/i
function byDirection(tags: string[], direction?: 'Long' | 'Short' | null) {
  const want = direction === 'Short' ? BEAR : direction === 'Long' ? BULL : null
  if (!want || !tags.some(t => BULL.test(t)) || !tags.some(t => BEAR.test(t))) return tags
  return [...tags.filter(t => want.test(t)), ...tags.filter(t => !want.test(t))]
}

/** Couleur d'une précision : verte si haussière, rouge si baissière, cobalt sinon. */
export const toneOf = (tag: string | null | undefined) => (!tag ? '' : BULL.test(tag) ? ' bull' : BEAR.test(tag) ? ' bear' : '')

// Boutons « pastilles » : un clic suffit, plus rapide qu'une liste déroulante.
// Clavier : Tab entre les groupes, flèches entre les pastilles, Espace pour cocher,
// et des touches directes (shortcuts) quand le groupe a le focus.
export function Chips({ options, value, onChange, multiple, exclusive = [], shortcuts, numbered, tags = [], cycle = tags }: {
  options: string[]
  value: string | string[] | null
  onChange: (v: string | string[] | null) => void
  multiple?: boolean
  exclusive?: string[]
  shortcuts?: Record<string, string>   // touche → option
  numbered?: boolean                   // sans lettres définies : 1 à 9 pour les 9 premières options
  tags?: string[]                      // précisions (ex. Bullish / Bearish) : chaque clic passe à la suivante, puis décoche
  cycle?: string[]                     // les mêmes, dans l'ordre des clics
}) {
  const raw = Array.isArray(value) ? value : value ? [value] : []
  const tagged = (o: string) => tags.length > 0 && !exclusive.includes(o) && options.includes(o)
  // Chaque valeur saisie, avec son option et sa précision, même retirée depuis : rien d'enregistré ne reste invisible.
  const parse = (x: string): [string, string | null] => {
    if (options.includes(x)) return [x, null]
    const known = splitTag(x, tags)
    if (known[1]) return known
    const i = x.lastIndexOf(TAG_SEP)
    return i > 0 && options.includes(x.slice(0, i)) ? [x.slice(0, i), x.slice(i + TAG_SEP.length)] : [x, null]
  }
  const parsed = raw.map(x => [x, ...parse(x)] as const)
  const tagOf = new Map(parsed.map(([, o, t]) => [o, t]))
  const selected = [...tagOf.keys()]
  const gone = selected.filter(o => !options.includes(o))   // valeurs qui ne sont plus proposées
  const without = (o: string) => parsed.filter(([, b]) => b !== o).map(([x]) => x)
  const drop = (o: string) => onChange(multiple ? without(o) : null)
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
      // Pas coché → 1re précision → suivante → … → décoché. Coché sans précision (ancien trade) ou avec une
      // précision retirée : le clic décoche, il n'ajoute jamais rien à ce qui était noté.
      const on = selected.includes(o), cur = tagOf.get(o)
      const next = !on ? cycle[0] : cur && cycle.includes(cur) ? cycle[cycle.indexOf(cur) + 1] : undefined
      if (!next) return drop(o)
      if (!multiple) return onChange(withTag(o, next))
      return onChange([...without(o).filter(x => !exclusive.includes(x)), withTag(o, next)])
    }
    if (!multiple) return onChange(selected.includes(o) ? null : o)
    if (selected.includes(o)) return onChange(without(o))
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
    if ((e.key === 'Delete' || e.key === 'Backspace') && tags.length) {
      e.preventDefault()
      const o = buttons[i].dataset.v
      if (o !== undefined && selected.includes(o)) drop(o)
      return
    }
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
    const removed = !options.includes(o)
    return (
      <button type="button" key={o} className={'chip' + (selected.includes(o) ? ' on' : '') + (removed ? ' gone' : '') + toneOf(t)} aria-pressed={selected.includes(o)}
        tabIndex={o === tabStop || removed ? 0 : -1} aria-label={text === o && !t ? undefined : withTag(o, t)} aria-keyshortcuts={k ? k.toUpperCase() : undefined}
        title={removed ? 'Plus proposée : un clic la retire de ce trade' : t ?? undefined}
        data-r={pos?.r} data-c={pos?.c} data-v={o} onFocus={() => setFocused(o)} onClick={() => toggle(o)}
        onContextMenu={tags.length && selected.includes(o) ? e => { e.preventDefault(); drop(o) } : undefined}>
        {text}{t && <span className={'chip-tag' + (tags.indexOf(t) > 0 ? ' alt' : '')} aria-hidden="true">{short(t, [...tags, t])}</span>}{k && <kbd aria-hidden="true">{k.toUpperCase()}</kbd>}
      </button>
    )
  }
  // Le mode d'emploi des précisions reste à l'écran : une infobulle ne se lit ni au doigt ni au clavier.
  const legend = tags.length > 0 && (
    <span className="tag-legend">
      Chaque clic : {cycle.map(t => `${t} (${short(t, tags)})`).join(', puis ')}, puis rien.<span className="tag-legend-keys"> Clic droit ou Suppr : décocher.</span>
    </span>
  )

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
      <>{legend}<div className="chip-matrix" ref={ref} onKeyDown={onKeyDown}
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
        {gone.length > 0 && (
          <div className="chip-mrow" role="presentation">
            <span className="chip-row-label" style={{ gridRow: groups.size + (rest.length ? 2 : 1), gridColumn: 1 }}>Retirées</span>
            <div className="chips" style={{ gridRow: groups.size + (rest.length ? 2 : 1), gridColumn: '2 / -1' }}>{gone.map(o => chip(o))}</div>
          </div>
        )}
      </div></>
    )
  }

  return <>{legend}<div className="chips" ref={ref} onKeyDown={onKeyDown}>{options.map(o => chip(o))}{gone.map(o => chip(o))}</div></>
}

export function ValueInput({ field, value, onChange, labelId, direction }: { field: Field; value: CustomValue | undefined; onChange: (v: CustomValue) => void; labelId?: string; direction?: 'Long' | 'Short' | null }) {
  const tags = tagsOf(useLists(), field.id)
  const cycle = byDirection(tags, direction)
  switch (field.type) {
    case 'checkbox':
      return <Chips numbered options={['Oui', 'Non']} value={value === true ? 'Oui' : value === false ? 'Non' : null}
        onChange={v => onChange(v === 'Oui' ? true : v === 'Non' ? false : null)} />
    case 'number':
      return <input type="number" step="any" aria-labelledby={labelId} value={typeof value === 'number' ? value : ''} onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))} />
    case 'text':
      return <input aria-labelledby={labelId} value={typeof value === 'string' ? value : ''} onChange={e => onChange(e.target.value || null)} />
    case 'select':
      return <Chips numbered tags={tags} cycle={cycle} options={field.options} value={typeof value === 'string' ? value : null} onChange={v => onChange(v as string | null)} />
    case 'multiselect':
      return <Chips numbered multiple tags={tags} cycle={cycle} options={field.options} exclusive={field.exclusive}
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
