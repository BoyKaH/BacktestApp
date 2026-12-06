import { computeStats, type RMode, type Stats } from './stats'
import type { Field, Trade } from './types'

export const NONE = 'Non renseigné'
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']

export interface Dimension {
  key: string
  label: string
  order: string[]          // ordre d'affichage par défaut
  values: (t: Trade) => string[]   // plusieurs valeurs possibles (choix multiples)
  multi?: boolean
}

export function buildDimensions(fields: Field[]): Dimension[] {
  const dims: Dimension[] = [
    { key: 'direction', label: 'Sens', order: ['Long', 'Short'], values: t => [t.direction] },
    { key: 'weekday', label: 'Jour', order: JOURS, values: t => [JOURS[(new Date(t.trade_date + 'T12:00:00').getDay() + 6) % 7]] },
    {
      key: 'hour', label: 'Heure', order: Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0') + 'h'),
      values: t => [t.trade_time ? t.trade_time.slice(0, 2) + 'h' : NONE],
    },
    { key: 'r_target', label: 'R target', order: [], values: t => [String(t.r_target).replace('.', ',') + ' R'] },
  ]
  for (const f of fields) {
    if (f.type === 'number') continue
    if (f.type === 'checkbox') {
      dims.push({ key: f.id, label: f.label, order: ['Oui', 'Non'], values: t => [t.custom[f.id] === true ? 'Oui' : t.custom[f.id] === false ? 'Non' : NONE] })
    } else if (f.type === 'multiselect') {
      dims.push({ key: f.id, label: f.label, order: f.options, multi: true, values: t => { const v = t.custom[f.id]; return Array.isArray(v) && v.length ? v : [NONE] } })
    } else {
      dims.push({ key: f.id, label: f.label, order: f.options, values: t => { const v = t.custom[f.id]; return typeof v === 'string' && v ? [v] : [NONE] } })
    }
  }
  return dims
}

export interface Group { value: string; trades: Trade[]; stats: Stats }

export function groupBy(trades: Trade[], dim: Dimension, mode: RMode): Group[] {
  const map = new Map<string, Trade[]>()
  for (const t of trades) for (const v of new Set(dim.values(t))) map.set(v, [...(map.get(v) ?? []), t])
  const rank = (v: string) => { const i = dim.order.indexOf(v); return v === NONE ? 1e9 : i < 0 ? 1e6 : i }
  return [...map.entries()]
    .map(([value, ts]) => ({ value, trades: ts, stats: computeStats(ts, mode) }))
    .sort((a, b) => rank(a.value) - rank(b.value) || a.value.localeCompare(b.value, 'fr', { numeric: true }))
}
