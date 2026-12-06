import type { CustomValue, Field } from '../lib/types'

const CHIP_LIMIT = 16
const SEP = ' — '

// Boutons « pastilles » : un clic suffit, plus rapide qu'une liste déroulante.
export function Chips({ options, value, onChange, multiple, exclusive = [] }: {
  options: string[]
  value: string | string[] | null
  onChange: (v: string | string[] | null) => void
  multiple?: boolean
  exclusive?: string[]
}) {
  const selected = Array.isArray(value) ? value : value ? [value] : []
  function toggle(o: string) {
    if (!multiple) return onChange(selected.includes(o) ? null : o)
    if (selected.includes(o)) return onChange(selected.filter(x => x !== o))
    if (exclusive.includes(o)) return onChange([o])
    onChange([...selected.filter(x => !exclusive.includes(x)), o])
  }
  const chip = (o: string, text = o) => (
    <button type="button" key={o} className={'chip' + (selected.includes(o) ? ' on' : '')} aria-pressed={selected.includes(o)} onClick={() => toggle(o)}>{text}</button>
  )

  // Valeurs du type « Daily — FVG » : affichées en grille, une ligne par préfixe.
  const grouped = options.filter(o => o.includes(SEP))
  if (grouped.length >= 6) {
    const groups = new Map<string, string[]>()
    for (const o of grouped) {
      const g = o.slice(0, o.indexOf(SEP))
      groups.set(g, [...(groups.get(g) ?? []), o])
    }
    const rest = options.filter(o => !o.includes(SEP))
    return (
      <div className="chip-grid">
        {[...groups].map(([g, opts]) => (
          <div key={g} className="chip-row">
            <span className="chip-row-label">{g}</span>
            <div className="chips">{opts.map(o => chip(o, o.slice(o.indexOf(SEP) + SEP.length)))}</div>
          </div>
        ))}
        {rest.length > 0 && <div className="chip-row"><span className="chip-row-label">Autres</span><div className="chips">{rest.map(o => chip(o))}</div></div>}
      </div>
    )
  }

  return <div className="chips">{options.map(o => chip(o))}</div>
}

export function ValueInput({ field, value, onChange, labelId }: { field: Field; value: CustomValue | undefined; onChange: (v: CustomValue) => void; labelId?: string }) {
  switch (field.type) {
    case 'checkbox':
      return (
        <div className="chips">
          <button type="button" className={'chip' + (value === true ? ' on' : '')} aria-pressed={value === true} onClick={() => onChange(value === true ? null : true)}>Oui</button>
          <button type="button" className={'chip' + (value === false ? ' on' : '')} aria-pressed={value === false} onClick={() => onChange(value === false ? null : false)}>Non</button>
        </div>
      )
    case 'number':
      return <input type="number" step="any" aria-labelledby={labelId} value={typeof value === 'number' ? value : ''} onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))} />
    case 'text':
      return <input aria-labelledby={labelId} value={typeof value === 'string' ? value : ''} onChange={e => onChange(e.target.value || null)} />
    case 'select':
      if (field.options.length > CHIP_LIMIT) {
        return (
          <select aria-labelledby={labelId} value={typeof value === 'string' ? value : ''} onChange={e => onChange(e.target.value || null)}>
            <option value="">—</option>
            {field.options.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        )
      }
      return <Chips options={field.options} value={typeof value === 'string' ? value : null} onChange={v => onChange(v as string | null)} />
    case 'multiselect':
      return <Chips multiple options={field.options} exclusive={field.exclusive}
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
