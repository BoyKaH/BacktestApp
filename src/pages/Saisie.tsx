import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { createTrade, deleteTrade, listFields, listTrades, updateTrade, type TradeInput } from '../lib/api'
import { useSessions } from '../lib/activeSession'
import type { Field, Trade } from '../lib/types'
import { TradeForm } from '../components/TradeForm'
import { TradesTable } from '../components/TradesTable'

export function SaisiePage() {
  const { sessions, activeId } = useSessions()
  const [fields, setFields] = useState<Field[]>([])
  const [trades, setTrades] = useState<Trade[]>([])
  const [editing, setEditing] = useState<Trade | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    const [f, t] = await Promise.all([listFields(), listTrades(activeId ? [activeId] : [])])
    setFields(f)
    setTrades(t)
  }, [activeId])

  useEffect(() => {
    setEditing(null)
    reload().catch(e => setError(e.message))
  }, [reload])

  const session = sessions.find(s => s.id === activeId)
  if (!session) {
    return <div className="page"><div className="card">Crée ou active une session dans l'onglet <Link to="/sessions">Sessions</Link> pour saisir des trades.</div></div>
  }

  const visibleFields = fields.filter(f => f.active)

  async function submit(t: TradeInput, id: string | null) {
    if (id) await updateTrade(id, t)
    else await createTrade(t)
    setEditing(null)
    await reload()
  }

  async function remove(t: Trade) {
    if (!window.confirm('Supprimer ce trade ?')) return
    try {
      await deleteTrade(t.id)
      if (editing?.id === t.id) setEditing(null)
      await reload()
    } catch (e) { setError((e as Error).message) }
  }

  return (
    <div className="saisie">
      <aside>
        <TradeForm fields={visibleFields} sessionId={session.id} editing={editing} onSubmit={submit} onCancelEdit={() => setEditing(null)} />
      </aside>
      <section>
        <div className="section-head">
          <h2>{session.name}</h2>
          <span className="muted">{trades.length} trade(s)</span>
        </div>
        {error && <p className="error">{error}</p>}
        <TradesTable trades={trades} fields={visibleFields} editingId={editing?.id ?? null} onEdit={setEditing} onDelete={remove} />
      </section>
    </div>
  )
}
