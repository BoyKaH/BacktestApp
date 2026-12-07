import { useLayoutEffect, useState } from 'react'
import { rObtenu, rSansBe } from '../lib/r'
import { PencilIcon, XIcon } from './Icons'
import type { Field, Trade } from '../lib/types'
import { formatValue } from './ValueInput'
import { missingOf } from '../lib/incomplete'
import { fmtSigned } from '../lib/format'

const PAGE = 50   // au-delà, la page devient longue et lourde à dessiner
const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
const jour = (iso: string) => JOURS[new Date(iso + 'T12:00:00').getDay()]
const dateFr = (iso: string) => iso.split('-').reverse().join('/')
const fmtR = (r: number | null) => (r === null ? '' : fmtSigned(r))

function tvLinks(text: string | null) {
  if (!text) return []
  const out: { label: string; url: string }[] = []
  const re = /([^\n]*?)\s*(https?:\/\/\S+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) out.push({ label: m[1].replace(/[:\-–\s]+$/, '').trim() || 'Capture', url: m[2] })
  return out
}

export function TradesTable({ noun = 'observation', onlyTodo = false, onComplete, trades, fields, editingId, flashId = null, onEdit, onDelete }: {
  noun?: 'observation' | 'trade'
  /** Journal : n'afficher que les trades à compléter. */
  onlyTodo?: boolean
  /** Journal : ouvre un trade sur le champ manquant. */
  onComplete?: (t: Trade, key: string) => void
  trades: Trade[]
  fields: Field[]
  editingId: string | null
  flashId?: string | null
  onEdit: (t: Trade) => void
  onDelete: (t: Trade) => void
}) {
  const [openId, setOpenId] = useState<string | null>(null)   // carte dépliée (téléphone)
  const [limit, setLimit] = useState(PAGE)
  // La ligne modifiée ou tout juste enregistrée doit rester affichée, même si elle est ancienne.
  const pinned = editingId ?? flashId
  useLayoutEffect(() => {
    const i = pinned ? trades.findIndex(t => t.id === pinned) : -1
    if (i >= 0) setLimit(l => Math.max(l, Math.ceil((trades.length - i) / PAGE) * PAGE))
  }, [pinned, trades])
  if (trades.length === 0) return <div className="card muted">{noun === 'trade' ? 'Aucun trade dans cette session. Remplis le formulaire pour noter le premier.' : 'Aucune observation dans cette session. Remplis le formulaire pour noter la première.'}</div>

  const journal = noun === 'trade'
  // numérotation chronologique, affichage du plus récent au plus ancien
  const rows = trades.map((t, i) => ({ t, n: i + 1, todo: journal ? missingOf(t, fields) : [] }))
    .filter(r => !onlyTodo || r.todo.length > 0).reverse()
  const shown = rows.slice(0, limit)
  const hidden = rows.length - shown.length
  // La colonne n'apparaît qu'une fois un contrat noté.
  const contract = !journal && trades.some(t => t.contract)
  const mouse = window.matchMedia('(pointer: fine)').matches

  return (
    <>
    <div className="table-wrap card">
      <table className="trades">
        <thead>
          <tr>
            <th className="sticky-col actions-col"><span className="sr-only">Actions</span></th>
            <th className="sticky-col num-col">n°</th>
            <th>Date</th><th>Heure</th><th>Sens</th>
            {journal ? <><th>Résultat</th><th>À compléter</th></> : <><th>Issue</th><th>R obtenu</th>{contract && <th>Contrat</th>}<th>R target</th></>}
            <th>Captures</th>
            {fields.map(f => <th key={f.id}>{f.label}</th>)}
            {!journal && <><th>Issue sans BE</th><th>R sans BE</th><th>R max</th></>}
            <th>Commentaire</th>
          </tr>
        </thead>
        <tbody>
          {shown.map(({ t, n, todo }) => {
            const r = rObtenu(t), rs = rSansBe(t)
            return (
              <tr key={t.id} data-id={t.id} className={(t.id === editingId ? 'editing' : t.id === flashId ? 'flash' : '') + (openId === t.id ? ' open' : '') + (todo.length ? ' todo' : '')} onDoubleClick={() => onEdit(t)} title={mouse ? 'Double-clic pour modifier' : undefined}>
                <td className="sticky-col actions-col">
                  <div className="row-actions">
                    <button className="more-btn" aria-expanded={openId === t.id} onClick={() => setOpenId(openId === t.id ? null : t.id)}>{openId === t.id ? 'Moins' : 'Détails'}</button>
                    <button data-edit className="icon" title="Modifier" aria-label={`Modifier le trade ${n}`} onClick={() => onEdit(t)}><PencilIcon /></button>
                    <button className="icon danger" title="Supprimer" aria-label={`Supprimer le trade ${n}`} onClick={() => onDelete(t)}><XIcon /></button>
                  </div>
                </td>
                <td className="sticky-col num-col muted">{n}</td>
                <td className="c-date"><span className="day">{jour(t.trade_date).slice(0, 3).toLowerCase()}.</span> {dateFr(t.trade_date)}</td>
                <td className="c-time">{t.trade_time?.slice(0, 5)}</td>
                <td className="c-dir">{t.direction}</td>
                {!journal && <td className="c-out"><span className={'tag tag-' + t.outcome.replace(' ', '')}>{t.outcome}</span></td>}
                <td className={'c-r num ' + (r === null ? '' : r < 0 ? 'neg' : r > 0 ? 'pos' : '')}><b>{fmtR(r)}</b></td>
                {journal && <td className="c-todo wrap">
                  {todo.map(m => <button key={m.key} type="button" className="todo-chip" onClick={() => onComplete?.(t, m.key)} aria-label={`Compléter ${m.label} du trade ${n}`}>{m.label}</button>)}
                </td>}
                {contract && <td className="num opt" data-label="Contrat">{t.contract}</td>}
                {!journal && <td className="num opt" data-label="R target">{t.r_target}</td>}
                <td className="links opt" data-label="Captures">{tvLinks(t.tv_links).length
                  ? tvLinks(t.tv_links).map((l, i) => <a key={i} href={l.url} target="_blank" rel="noreferrer">{l.label}</a>)
                  : t.tv_links && <span className="muted">{t.tv_links}</span>}</td>
                {fields.map(f => <td key={f.id} data-label={f.label} className={f.type === 'multiselect' ? 'wrap multi opt' : f.options.some(o => o.length > 28) ? 'wrap long opt' : 'wrap opt'}>{formatValue(f, t.custom[f.id])}</td>)}
                {!journal && <><td className="opt" data-label="Issue sans BE">{t.outcome_no_be ?? ''}</td>
                <td data-label="R sans BE" className={'opt num ' + (rs === null ? '' : rs < 0 ? 'neg' : rs > 0 ? 'pos' : '')}>{fmtR(rs)}</td>
                <td className="num opt" data-label="R max">{t.r_max ?? ''}</td></>}
                <td className="wrap comment opt" data-label="Commentaire">{t.comment}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
    {hidden > 0 && (
      <p className="more-rows">
        <span className="muted">{shown.length} sur {rows.length} affichés, les plus récents.</span>
        <button type="button" onClick={() => setLimit(limit + PAGE)}>Afficher {Math.min(PAGE, hidden)} de plus</button>
        <button type="button" className="link" onClick={() => setLimit(rows.length)}>Tout afficher</button>
      </p>
    )}
    </>
  )
}
