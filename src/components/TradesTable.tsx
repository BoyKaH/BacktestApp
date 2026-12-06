import { rObtenu, rSansBe } from '../lib/r'
import type { Field, Trade } from '../lib/types'
import { formatValue } from './ValueInput'

const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
const jour = (iso: string) => JOURS[new Date(iso + 'T12:00:00').getDay()]
const dateFr = (iso: string) => iso.split('-').reverse().join('/')
const fmtR = (r: number | null) => (r === null ? '' : (r > 0 ? '+' : '') + r.toLocaleString('fr-FR', { maximumFractionDigits: 2 }))

function tvLinks(text: string | null) {
  if (!text) return []
  const out: { label: string; url: string }[] = []
  const re = /([^\n]*?)\s*(https?:\/\/\S+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) out.push({ label: m[1].replace(/[:\-–\s]+$/, '').trim() || 'TV', url: m[2] })
  return out
}

export function TradesTable({ trades, fields, editingId, flashId = null, onEdit, onDelete }: {
  trades: Trade[]
  fields: Field[]
  editingId: string | null
  flashId?: string | null
  onEdit: (t: Trade) => void
  onDelete: (t: Trade) => void
}) {
  if (trades.length === 0) return <div className="card muted">Aucune observation dans cette séance. Remplis le formulaire pour noter la première.</div>

  // numérotation chronologique, affichage du plus récent au plus ancien
  const rows = trades.map((t, i) => ({ t, n: i + 1 })).reverse()

  return (
    <div className="table-wrap card">
      <table className="trades">
        <thead>
          <tr>
            <th className="sticky-col actions-col"><span className="sr-only">Actions</span></th>
            <th className="sticky-col num-col">n°</th>
            <th>Date</th><th>Jour</th><th>Heure</th><th>Sens</th><th>TV</th>
            {fields.map(f => <th key={f.id}>{f.label}</th>)}
            <th>R target</th><th>Issue</th><th>Sans BE</th><th>R obtenu</th><th>R sans BE</th><th>R max</th><th>Commentaire</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ t, n }) => {
            const r = rObtenu(t), rs = rSansBe(t)
            return (
              <tr key={t.id} className={t.id === editingId ? 'editing' : t.id === flashId ? 'flash' : ''} onDoubleClick={() => onEdit(t)} title="Double-clic pour modifier">
                <td className="sticky-col actions-col">
                  <div className="row-actions">
                    <button className="icon" title="Modifier" aria-label={`Modifier le trade ${n}`} onClick={() => onEdit(t)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button>
                    <button className="icon danger" title="Supprimer" aria-label={`Supprimer le trade ${n}`} onClick={() => onDelete(t)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg></button>
                  </div>
                </td>
                <td className="sticky-col num-col muted">{n}</td>
                <td>{dateFr(t.trade_date)}</td>
                <td>{jour(t.trade_date)}</td>
                <td>{t.trade_time?.slice(0, 5)}</td>
                <td>{t.direction}</td>
                <td className="links">{tvLinks(t.tv_links).map((l, i) => <a key={i} href={l.url} target="_blank" rel="noreferrer">{l.label}</a>)}</td>
                {fields.map(f => <td key={f.id} className="wrap">{formatValue(f, t.custom[f.id])}</td>)}
                <td>{t.r_target}</td>
                <td><span className={'tag tag-' + t.outcome.replace(' ', '')}>{t.outcome}</span></td>
                <td>{t.outcome_no_be ?? ''}</td>
                <td className={r === null ? '' : r < 0 ? 'neg' : r > 0 ? 'pos' : ''}><b>{fmtR(r)}</b></td>
                <td className={rs === null ? '' : rs < 0 ? 'neg' : rs > 0 ? 'pos' : ''}>{fmtR(rs)}</td>
                <td>{t.r_max ?? ''}</td>
                <td className="wrap comment">{t.comment}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
