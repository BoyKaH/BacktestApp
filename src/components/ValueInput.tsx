import type { CustomValue, Field } from '../lib/types'

const CHIP_LIMIT = 10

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
  return (
    <div className="chips">
      {options.map(o => (
        <button type="button" key={o} className={'chip' + (selected.includes(o) ? ' on' : '')} onClick={() => toggle(o)}>{o}</button>
      ))}
    </div>
  )
}

export function ValueInput({ field, value, onChange }: { field: Field; value: CustomValue | undefined; onChange: (v: CustomValue) => void }) {
  switch (field.type) {
    case 'checkbox':
      return (
        <div className="chips">
          <button type="button" className={'chip' + (value === true ? ' on' : '')} onClick={() => onChange(value === true ? null : true)}>Oui</button>
          <button type="button" className={'chip' + (value === false ? ' on' : '')} onClick={() => onChange(value === false ? null : false)}>Non</button>
        </div>
      )
    case 'number':
      return <input type="number" step="any" value={typeof value === 'number' ? value : ''} onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))} />
    case 'text':
      return <input value={typeof value === 'string' ? value : ''} onChange={e => onChange(e.target.value || null)} />
    case 'select':
      if (field.options.length > CHIP_LIMIT) {
        return (
          <select value={typeof value === 'string' ? value : ''} onChange={e => onChange(e.target.value || null)}>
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
