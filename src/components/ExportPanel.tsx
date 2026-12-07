import { useState } from 'react'
import { listFields, listTrades, type SessionCount } from '../lib/api'
import { buildCsv, csvName, download } from '../lib/export'
import { explain } from '../lib/errors'
import { noun, useMode } from '../lib/mode'
import type { Session } from '../lib/types'

/** Choix des sessions à exporter, puis téléchargement d'un CSV (une ligne par trade). */
export function ExportPanel({ sessions, counts, activeId, onClose }: {
  sessions: Session[]
  counts: Record<string, SessionCount> | null
  activeId: string | null
  onClose: () => void
}) {
  const mode = useMode()
  const word = noun(mode)
  // Par défaut : les sessions en cours, sans les archivées.
  const [picked, setPicked] = useState<Set<string>>(() => {
    const open = sessions.filter(s => !s.archived).map(s => s.id)
    return new Set(open.length ? open : activeId ? [activeId] : [])
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  const total = counts ? [...picked].reduce((n, id) => n + (counts[id]?.n ?? 0), 0) : null
  const toggle = (id: string) => { setDone(null); setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n }) }
  const all = (on: boolean) => { setDone(null); setPicked(new Set(on ? sessions.map(s => s.id) : [])) }

  async function run() {
    setBusy(true); setError(null); setDone(null)
    try {
      const chosen = sessions.filter(s => picked.has(s.id))
      const [trades, fields] = await Promise.all([listTrades(chosen.map(s => s.id)), listFields()])
      const name = csvName(mode, chosen)
      download(name, buildCsv(mode, chosen, trades, fields))
      setDone(`${name} : ${trades.length} ${word}${trades.length > 1 ? 's' : ''}.`)
    } catch (e) { setError(explain('préparer l\'export', e)) }
    finally { setBusy(false) }
  }

  return (
    <section className="card export-panel" aria-labelledby="export-title">
      <h2 id="export-title" className="export-title">Exporter en CSV</h2>
      <p className="muted small">Une ligne par {word}, avec sa session. Le fichier s'ouvre dans Excel et peut être envoyé tel quel à une IA.</p>
      <fieldset className="export-list">
        <legend className="sr-only">Sessions à exporter</legend>
        {sessions.map(s => (
          <label key={s.id} className="export-item">
            <input type="checkbox" checked={picked.has(s.id)} onChange={() => toggle(s.id)} />
            <span className="grow">{s.name}{s.archived && <span className="badge muted-badge">archivée</span>}</span>
            <span className="muted small num">{counts ? counts[s.id]?.n ?? 0 : '…'}</span>
          </label>
        ))}
      </fieldset>
      <div className="actions export-actions">
        <button type="button" className="link" onClick={() => all(true)}>Tout cocher</button>
        <button type="button" className="link" onClick={() => all(false)}>Tout décocher</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {done && <p className="small" role="status">Téléchargé : {done}</p>}
      <div className="actions">
        <button type="button" className="primary" disabled={busy || picked.size === 0} onClick={run}>
          {busy ? 'Préparation…' : `Télécharger${total !== null ? ` (${total} ${word}${total > 1 ? 's' : ''})` : ''}`}
        </button>
        <button type="button" onClick={onClose}>Fermer</button>
      </div>
    </section>
  )
}
