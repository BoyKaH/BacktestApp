import { useEffect, useState, type FormEvent } from 'react'
import { countTradesBySession, createSession, deleteSession, peekCounts, updateSession, type SessionCount } from '../lib/api'
import { useSessions } from '../lib/activeSession'
import type { Session } from '../lib/types'
import { PageHead } from '../components/PageHead'
import { explain } from '../lib/errors'
import { OutcomeBar, OutcomeCounts } from '../components/Outcomes'
import { useMode } from '../lib/mode'
import { dateFr } from '../lib/format'
import { ExportPanel } from '../components/ExportPanel'

const ZERO: SessionCount = { n: 0, tp: 0, sl: 0, be: 0 }

// Mesure de ligne : le nombre de trades, puis leur répartition TP / SL / BE.
function RowMeasure({ c, journal, s }: { c: SessionCount | null; journal: boolean; s: Session }) {
  if (!c) return <div className="row-measure"><p><span className="num">…</span> trades</p></div>
  return (
    <div className="row-measure">
      <p><span className="num">{c.n}</span> trade{c.n > 1 ? 's' : ''}</p>
      {c.n > 0 && <>
        <OutcomeBar win={c.tp} loss={c.sl} be={c.be} />
        <p className="small"><OutcomeCounts win={c.tp} loss={c.sl} be={c.be} labels={journal ? [c.tp > 1 ? 'gains' : 'gain', c.sl > 1 ? 'pertes' : 'perte', 'BE'] : ['TP', 'SL', 'BE']} /></p>
        {!journal && s.resume_date && <p className="small">Arrêté sur les charts au <span className="num">{dateFr(s.resume_date)}</span>{s.resume_time && <> à <span className="num">{s.resume_time.slice(0, 5)}</span></>}{s.resume_note && <> · {s.resume_note}</>}</p>}
        {!journal && c.last && <p className="small">Tu en étais {c.last.contract && <>sur <b className="num">{c.last.contract}</b>, </>}au <span className="num">{dateFr(c.last.trade_date)}</span></p>}
      </>}
    </div>
  )
}

export function SessionsPage() {
  const { sessions, loaded, activeId, setActiveId, reload } = useSessions()
  const journal = useMode() === 'journal'
  const archivedN = sessions.filter(s => s.archived).length
  const [counts, setCounts] = useState<Record<string, SessionCount> | null>(() => peekCounts() ?? null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)   // session dont la suppression attend confirmation
  const [typed, setTyped] = useState('')
  const [exporting, setExporting] = useState(false)

  useEffect(() => { countTradesBySession().then(setCounts).catch(e => setError(explain('compter les trades des sessions', e))) }, [sessions])

  async function run(fn: () => Promise<unknown>) {
    setError(null)
    try { await fn(); await reload() } catch (e) { setError(explain('enregistrer ce changement', e)) }
  }

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await run(async () => {
      const s = await createSession(name.trim(), description.trim() || null)
      setActiveId(s.id)
      setName('')
      setDescription('')
    })
  }

  // Archiver la session active : la saisie passe à une autre, sinon les trades iraient dans l'archive.
  async function archive(s: Session) {
    if (!s.archived && s.id === activeId) setActiveId(sessions.find(x => x.id !== s.id && !x.archived)?.id ?? null)
    await run(() => updateSession(s.id, { archived: !s.archived }))
  }

  function cancelDelete(id: string) {
    setConfirm(null)
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-delete="${id}"]`)?.focus())
  }

  async function remove(s: Session) {
    if (!counts) return
    setConfirm(null)
    await run(() => deleteSession(s.id))
  }

  return (
    <div className="page">
      <PageHead title="Sessions" figure={loaded ? sessions.length : '…'}
        note={loaded ? archivedN > 0 && `dont ${archivedN} archivée${archivedN > 1 ? 's' : ''}` : 'Chargement…'}>
        {sessions.length > 0 && <button type="button" aria-expanded={exporting} onClick={() => setExporting(!exporting)}>Exporter en CSV</button>}
      </PageHead>
      {loaded && sessions.length === 0 && <p className="muted lede">Nomme une session comme tu veux ({journal ? 'compte, période, instrument…' : 'période, version de stratégie, instrument…'}). Les trades saisis vont dans la session active. {journal ? 'Le Dashboard peut' : "Le Dashboard et l'Analyse peuvent"} combiner plusieurs sessions.</p>}

      {error && <p className="error" role="alert">{error}</p>}
      {exporting && <ExportPanel sessions={sessions} counts={counts} activeId={activeId} onClose={() => setExporting(false)} />}

      <div className="list">
        {sessions.length === 0 && loaded && <p className="muted">Aucune session pour l'instant : crée la première ci-dessous.</p>}
        {sessions.map(s => (
          <div key={s.id} className={'card list-item' + (s.archived ? ' archived' : '')}>
            {editing === s.id
              ? <EditSession session={s} onDone={() => setEditing(null)} run={run} />
              : <>
                  <div className="grow">
                    <div className="item-title">
                      {s.name}
                      {s.id === activeId && <span className="badge">active</span>}
                      {s.archived && <span className="badge muted-badge">archivée</span>}
                    </div>
                    {s.description && <div className="muted">{s.description}</div>}
                    <div className="muted small">créée le {new Date(s.created_at).toLocaleDateString('fr-FR')}</div>
                  </div>
                  <RowMeasure c={counts ? counts[s.id] ?? ZERO : null} journal={journal} s={s} />
                  <div className="actions">
                    {s.id !== activeId && !s.archived && <button onClick={() => setActiveId(s.id)}>Activer</button>}
                    <button onClick={() => setEditing(s.id)}>Renommer</button>
                    <button onClick={() => archive(s)}>{s.archived ? 'Désarchiver' : 'Archiver'}</button>
                    <button className="danger" data-delete={s.id} disabled={!counts} title={counts ? undefined : 'Comptage des trades en cours'} onClick={() => { setConfirm(s.id); setTyped('') }}>Supprimer</button>
                  </div>
                  {confirm === s.id && (
                    <form className="delete-confirm warn" onSubmit={e => { e.preventDefault(); void remove(s) }}>
                      <p>
                        {(counts?.[s.id]?.n ?? 0) > 0
                          ? <>Supprimer « {s.name} » efface aussi {(counts?.[s.id]?.n ?? 0) > 1 ? `ses ${counts?.[s.id]?.n} trades` : 'son trade'}, définitivement. Pour les garder hors de vue, <b>archive</b> la session à la place.</>
                          : <>Supprimer « {s.name} » ? Elle ne contient aucun trade.</>}
                      </p>
                      {(counts?.[s.id]?.n ?? 0) > 0 && (
                        <label>Tape le nom de la session pour confirmer
                          <input value={typed} onChange={e => setTyped(e.target.value)} autoFocus autoComplete="off" />
                        </label>
                      )}
                      <div className="actions">
                        <button className="danger" disabled={(counts?.[s.id]?.n ?? 0) > 0 && typed.trim() !== s.name}>Supprimer définitivement</button>
                        <button type="button" onClick={() => cancelDelete(s.id)}>Annuler</button>
                      </div>
                    </form>
                  )}
                </>}
          </div>
        ))}
      </div>

      <form className="card row-form" onSubmit={add} aria-label="Nouvelle session">
        <input aria-label="Nom de la session" placeholder="Nom de la nouvelle session, ex. NQ Janvier 2026" value={name} onChange={e => setName(e.target.value)} />
        <input aria-label="Description de la session" placeholder="Description (optionnel)" value={description} onChange={e => setDescription(e.target.value)} />
        <button className="primary" disabled={!name.trim()}>Créer la session</button>
      </form>
    </div>
  )
}

function EditSession({ session, onDone, run }: { session: Session; onDone: () => void; run: (fn: () => Promise<unknown>) => Promise<void> }) {
  const [name, setName] = useState(session.name)
  const [description, setDescription] = useState(session.description ?? '')
  return (
    <form className="row-form grow" onSubmit={async e => {
      e.preventDefault()
      await run(() => updateSession(session.id, { name: name.trim() || session.name, description: description.trim() || null }))
      onDone()
    }}>
      <input aria-label="Nom de la session" value={name} onChange={e => setName(e.target.value)} autoFocus />
      <input aria-label="Description de la session" value={description} placeholder="Description" onChange={e => setDescription(e.target.value)} />
      <button className="primary">Enregistrer</button>
      <button type="button" onClick={onDone}>Annuler</button>
    </form>
  )
}
