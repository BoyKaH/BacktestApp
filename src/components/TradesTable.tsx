import { useState } from 'react'
import { rObtenu, rSansBe } from '../lib/r'
import { PencilIcon, XIcon } from './Icons'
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
  while ((m = re.exec(text))) out.push({ label: m[1].replace(/[:\-–\s]+$/, '').trim() || 'Capture', url: m[2] })
  return out
}

export function TradesTable({ noun = 'observation', trades, fields, editingId, flashId = null, onEdit, onDelete }: {
  noun?: 'observation' | 'trade'
  trades: Trade[]
  fields: Field[]
  editingId: string | null
  flashId?: string | null
  onEdit: (t: Trade) => void
  onDelete: (t: Trade) => void
}) {
  const [openId, setOpenId] = useState<string | null>(null)   // carte dépliée (téléphone)
  if (trades.length === 0) return <div className="card muted">{noun === 'trade' ? 'Aucun trade dans cette session. Remplis le formulaire pour noter le premier.' : 'Aucune observation dans cette session. Remplis le formulaire pour noter la première.'}</div>

  // numérotation chronologique, affichage du plus récent au plus ancien
  const rows = trades.map((t, i) => ({ t, n: i + 1 })).reverse()

  return (
    <div className="table-wrap card">
      <table className="trades">
        <thead>
          <tr>
            <th className="sticky-col actions-col"><span className="sr-only">Actions</span></th>
            <th className="sticky-col num-col">n°</th>
            <th>Date</th><th>Jour</th><th>Heure</th><th>Sens</th><th>Captures</th>
            {fields.map(f => <th key={f.id}>{f.label}</th>)}
            <th>R target</th><th>Issue</th><th>Issue sans BE</th><th>R obtenu</th><th>R sans BE</th><th>R max</th><th>Commentaire</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ t, n }) => {
            const r = rObtenu(t), rs = rSansBe(t)
            return (
              <tr key={t.id} data-id={t.id} className={(t.id === editingId ? 'editing' : t.id === flashId ? 'flash' : '') + (openId === t.id ? ' open' : '')} onDoubleClick={() => onEdit(t)} title="Double-clic pour modifier">
                <td className="sticky-col actions-col">
                  <div className="row-actions">
                    <button className="more-btn" aria-expanded={openId === t.id} onClick={() => setOpenId(openId === t.id ? null : t.id)}>{openId === t.id ? 'Moins' : 'Détails'}</button>
                    <button className="icon" title="Modifier" aria-label={`Modifier le trade ${n}`} onClick={() => onEdit(t)}><PencilIcon /></button>
                    <button className="icon danger" title="Supprimer" aria-label={`Supprimer le trade ${n}`} onClick={() => onDelete(t)}><XIcon /></button>
                  </div>
                </td>
                <td className="sticky-col num-col muted">{n}</td>
                <td className="c-date">{dateFr(t.trade_date)}</td>
                <td className="opt" data-label="Jour">{jour(t.trade_date)}</td>
                <td className="c-time">{t.trade_time?.slice(0, 5)}</td>
                <td className="c-dir">{t.direction}</td>
                <td className="links opt" data-label="Captures">{tvLinks(t.tv_links).map((l, i) => <a key={i} href={l.url} target="_blank" rel="noreferrer">{l.label}</a>)}</td>
                {fields.map(f => <td key={f.id} data-label={f.label} className={f.type === 'multiselect' ? 'wrap multi opt' : 'wrap opt'}>{formatValue(f, t.custom[f.id])}</td>)}
                <td className="num opt" data-label="R target">{t.r_target}</td>
                <td className="c-out"><span className={'tag tag-' + t.outcome.replace(' ', '')}>{t.outcome}</span></td>
                <td className="opt" data-label="Issue sans BE">{t.outcome_no_be ?? ''}</td>
                <td className={'c-r num ' + (r === null ? '' : r < 0 ? 'neg' : r > 0 ? 'pos' : '')}><b>{fmtR(r)}</b></td>
                <td data-label="R sans BE" className={'opt num ' + (rs === null ? '' : rs < 0 ? 'neg' : rs > 0 ? 'pos' : '')}>{fmtR(rs)}</td>
                <td className="num opt" data-label="R max">{t.r_max ?? ''}</td>
                <td className="wrap comment opt" data-label="Commentaire">{t.comment}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
