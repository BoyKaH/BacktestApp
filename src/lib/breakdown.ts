import { computeStats, type RMode, type Stats } from './stats'
import type { Field, Trade } from './types'
import { getMode } from './mode'
import { FAV, IN, OTHER, OUT, sessionName, windowName, windowsOf, type ToiConfig } from './toi'
import { colOf, inGrid, isGrouped, parseGrid, rowOf, splitTag } from './grid'

export const NONE = 'Non renseigné'
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']

export interface Dimension {
  key: string
  label: string
  order: string[]          // ordre d'affichage par défaut
  values: (t: Trade) => string[]   // plusieurs valeurs possibles (choix multiples)
  multi?: boolean
}

export function buildDimensions(fields: Field[], tagInfo: (fieldId: string) => { values: string[]; label: string } | null = () => null): Dimension[] {
  const dims: Dimension[] = [
    { key: 'direction', label: 'Sens', order: ['Long', 'Short'], values: t => [t.direction] },
    { key: 'weekday', label: 'Jour', order: JOURS, values: t => [JOURS[(new Date(t.trade_date + 'T12:00:00').getDay() + 6) % 7]] },
    {
      key: 'hour', label: 'Heure', order: Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0') + 'h'),
      values: t => [t.trade_time ? t.trade_time.slice(0, 2) + 'h' : NONE],
    },
  ]
  if (getMode() === 'backtest') dims.push({ key: 'r_target', label: 'R target', order: [], values: t => [String(t.r_target).replace('.', ',') + ' R'] })
  for (const f of fields) {
    if (f.type === 'number') continue
    if (f.type === 'checkbox') {
      dims.push({ key: f.id, label: f.label, order: ['Oui', 'Non'], values: t => [t.custom[f.id] === true ? 'Oui' : t.custom[f.id] === false ? 'Non' : NONE] })
    } else {
      const multi = f.type === 'multiselect'
      const raw = (t: Trade): string[] => { const v = t.custom[f.id]; return Array.isArray(v) ? v : typeof v === 'string' && v ? [v] : [] }
      const vals = (t: Trade) => { const v = raw(t); return v.length ? v : [NONE] }
      const info = tagInfo(f.id)
      const tags = info?.values ?? []
      const tl = info?.label ?? ''
      const base = (x: string) => splitTag(x, tags)[0]
      dims.push({ key: f.id, label: f.label, order: f.options, multi, values: vals })
      // Précision sur chaque valeur (ex. Bullish / Bearish) : lecture par précision seule, et par valeur sans elle.
      if (tags.length) {
        dims.push({ key: f.id + ':sens', label: f.label + ' · ' + tl, order: tags, multi, values: t => { const v = raw(t); return v.length ? [...new Set(v.map(x => splitTag(x, tags)[1] ?? NONE))] : [NONE] } })
        if (!isGrouped(f.options)) dims.push({ key: f.id + ':base', label: f.label + ' · sans ' + tl, order: f.options, multi, values: t => { const v = raw(t); return v.length ? [...new Set(v.map(base))] : [NONE] } })
      }
      // Colonne par timeframe : on peut aussi la lire par timeframe seul, ou par type seul.
      if (isGrouped(f.options)) {
        const g = parseGrid(f.options)
        const by = (part: (o: string) => string) => (t: Trade) => { const v = raw(t); return v.length ? [...new Set(v.map(x => inGrid(x) ? part(x) : x))] : [NONE] }
        dims.push({ key: f.id + ':tf', label: f.label + ' · timeframe', order: [...g.rows, ...g.rest], multi, values: by(x => rowOf(x)) })
        dims.push({ key: f.id + ':type', label: f.label + ' · type', order: [...g.cols, ...g.rest], multi, values: by(x => colOf(base(x))) })
        if (tags.length) {
          dims.push({ key: f.id + ':typesens', label: f.label + ' · type et ' + tl, order: g.cols.flatMap(c => tags.map(t => c + ' · ' + t)), multi, values: by(colOf) })
          dims.push({ key: f.id + ':nosens', label: f.label + ' · sans ' + tl, order: f.options, multi, values: t => { const v = raw(t); return v.length ? [...new Set(v.map(base))] : [NONE] } })
        }
      }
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

// Macros (TOI) : dans / hors fenêtre, favorites, par session, par fenêtre.
// Un trade sans heure d'entrée est « Non renseigné ». Les fenêtres peuvent se chevaucher : lectures à choix multiples.
export const TOI_KEYS = ['toi', 'toi:fav', 'toi:session', 'toi:window']
export function toiDimensions(c: ToiConfig): Dimension[] {
  const on = c.windows.filter(x => x.on)
  const uniq = (xs: string[]) => [...new Set(xs)]
  const of = (t: Trade) => windowsOf(t, c)
  return [
    { key: 'toi', label: 'Macro (TOI)', order: [IN, OUT], values: t => { const w = of(t); return [w === null ? NONE : w.length ? IN : OUT] } },
    { key: 'toi:fav', label: 'Macro · favorite', order: [FAV, OTHER, OUT], values: t => { const w = of(t); return [w === null ? NONE : w.some(x => x.fav) ? FAV : w.length ? OTHER : OUT] } },
    { key: 'toi:session', label: 'Macro · session', multi: true, order: [...uniq(on.map(sessionName)), OUT], values: t => { const w = of(t); return w === null ? [NONE] : w.length ? uniq(w.map(sessionName)) : [OUT] } },
    { key: 'toi:window', label: 'Macro · fenêtre', multi: true, order: [...on.map(windowName), OUT], values: t => { const w = of(t); return w === null ? [NONE] : w.length ? w.map(windowName) : [OUT] } },
  ]
}
