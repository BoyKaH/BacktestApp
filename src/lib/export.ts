import { formatValue, isEmpty } from '../components/ValueInput'
import { byTradeOrder } from './api'
import { rObtenu, rSansBe } from './r'
import type { Mode } from './mode'
import type { Field, Session, Trade } from './types'

// Export CSV : une ligne par trade, en-têtes lisibles, la session sur chaque ligne.
// Point-virgule et virgule décimale pour qu'Excel en français l'ouvre en colonnes ;
// UTF-8 avec BOM pour les accents. Une IA lit ce format tel quel.

const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
const jour = (iso: string) => JOURS[new Date(iso + 'T12:00:00').getDay()]
const num = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(Math.round(v * 10000) / 10000).replace('.', ','))
const hm = (t: string | null | undefined) => t?.slice(0, 5) ?? ''

// Excel lirait « =… », « +… », « -… » ou « @… » comme une formule (« - pas de BOS » deviendrait #NOM?) :
// un espace devant garde le texte tel quel. Les nombres, eux, sont écrits sans.
const text = (v: string | null | undefined) => { const t = (v ?? '').trim(); return /^[=+\-@]/.test(t) ? ' ' + t : t }

function cell(v: string): string {
  return /[;"\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v
}

/** Les colonnes à exporter : les actives, plus les inactives encore remplies sur un trade exporté. */
function columnsFor(fields: Field[], trades: Trade[]): { f: Field; head: string }[] {
  const used = fields.filter(f => f.active || trades.some(t => !isEmpty(t.custom?.[f.id])))
  const seen = new Map<string, number>()
  return used.map(f => {
    const k = (seen.get(f.label) ?? 0) + 1
    seen.set(f.label, k)
    return { f, head: k > 1 ? `${f.label} (${k})` : f.label }
  })
}

export function buildCsv(mode: Mode, sessions: Session[], trades: Trade[], fields: Field[]): string {
  const journal = mode === 'journal'
  // Sessions de la plus ancienne à la plus récente, trades dans l'ordre de la Saisie.
  const ordered = [...sessions].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0))
  const bySession = new Map(ordered.map(s => [s.id, [] as Trade[]]))
  for (const t of trades) bySession.get(t.session_id)?.push(t)
  const exported = ordered.flatMap(s => bySession.get(s.id)!.sort(byTradeOrder).map((t, i) => ({ s, t, n: i + 1 })))
  const cols = columnsFor(fields, exported.map(x => x.t))
  const withContract = !journal && exported.some(x => x.t.contract)

  const head = [
    'Session', 'N°', 'Date', 'Jour', 'Heure', 'Sens',
    ...(journal
      ? ['Résultat (R)']
      : ['Issue', 'R obtenu', 'R target', 'Issue sans BE', 'R sans BE', 'R max', "Fin d'observation", ...(withContract ? ['Contrat'] : [])]),
    ...cols.map(c => c.head),
    'Captures', 'Commentaire',
  ]
  const rows = exported.map(({ s, t, n }) => [
    text(s.name), String(n), t.trade_date, jour(t.trade_date), hm(t.trade_time), t.direction,
    ...(journal
      ? [num(rObtenu(t))]
      : [t.outcome, num(rObtenu(t)), num(t.r_target), t.outcome_no_be ?? '', num(rSansBe(t)), num(t.r_max), hm(t.end_time), ...(withContract ? [text(t.contract)] : [])]),
    ...cols.map(({ f }) => {
      const v = t.custom?.[f.id]
      return f.type === 'number' && typeof v === 'number' ? num(v) : text(formatValue(f, v))
    }),
    // Plusieurs captures : une par ligne dans la cellule.
    text(t.tv_links), text(t.comment),
  ])
  return '\uFEFF' + [head, ...rows].map(r => r.map(cell).join(';')).join('\r\n') + '\r\n'
}

/** Nom de fichier : le carnet, la session s'il n'y en a qu'une, la date du jour. */
export function csvName(mode: Mode, sessions: Session[], today = new Date()): string {
  const d = today.toISOString().slice(0, 10)
  const one = sessions.length === 1
    ? '-' + sessions[0].name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
    : ''
  return `TradingBook-${mode}${one}-${d}.csv`
}

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
