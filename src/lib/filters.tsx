import { useEffect, useMemo, useState } from 'react'
import { listFields, listTrades } from './api'
import { useSessions } from './activeSession'
import type { RMode } from './stats'
import type { Field, Trade } from './types'

// Filtres partagés entre Dashboard et Analyse (mémorisés dans le navigateur).
const KEY = 'backtestapp.dashboard'
export type Range = 'all' | '30' | '90' | '365' | 'custom'
export interface Filters { sessionIds: string[]; range: Range; from: string; to: string; mode: RMode }

const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('sv-SE') }

function load(): Filters | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null }
}

export function useTradeFilters() {
  const { sessions, activeId } = useSessions()
  const [f, setF] = useState<Filters>(() => load() ?? { sessionIds: [], range: 'all', from: '', to: '', mode: 'be' })
  const [trades, setTrades] = useState<Trade[]>([])
  const [fields, setFields] = useState<Field[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const sessionIds = useMemo(() => {
    const valid = f.sessionIds.filter(id => sessions.some(s => s.id === id))
    return valid.length ? valid : activeId ? [activeId] : []
  }, [f.sessionIds, sessions, activeId])

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(f)) }, [f])
  useEffect(() => { listFields().then(setFields).catch(e => setError(e.message)) }, [])
  useEffect(() => {
    setLoading(true)
    listTrades(sessionIds).then(t => { setTrades(t); setError(null) }).catch(e => setError(e.message)).finally(() => setLoading(false))
  }, [sessionIds])

  const filtered = useMemo(() => {
    let from = '', to = ''
    if (f.range === 'custom') { from = f.from; to = f.to }
    else if (f.range !== 'all') from = daysAgo(Number(f.range))
    return trades.filter(t => (!from || t.trade_date >= from) && (!to || t.trade_date <= to))
  }, [trades, f])

  return { f, setF, sessionIds, trades: filtered, fields, loading, error }
}

export function FiltersBar({ f, setF, sessionIds }: Pick<ReturnType<typeof useTradeFilters>, 'f' | 'setF' | 'sessionIds'>) {
  const { sessions } = useSessions()
  const shown = sessions.filter(x => !x.archived || sessionIds.includes(x.id))
  function toggleSession(id: string) {
    const next = sessionIds.includes(id) ? sessionIds.filter(x => x !== id) : [...sessionIds, id]
    setF({ ...f, sessionIds: next.length ? next : sessionIds })
  }
  return (
    <div className="filters">
      <div className="filter-group">
        <span className="muted small">Sessions</span>
        <div className="chips">
          {shown.map(x => <button key={x.id} className={'chip' + (sessionIds.includes(x.id) ? ' on' : '')} onClick={() => toggleSession(x.id)}>{x.name}</button>)}
          {shown.length > 1 && <button className="chip ghost-chip" onClick={() => setF({ ...f, sessionIds: shown.map(x => x.id) })}>Toutes</button>}
        </div>
      </div>
      <div className="filter-group">
        <span className="muted small">Période</span>
        <div className="chips">
          {([['all', 'Tout'], ['30', '30 j'], ['90', '90 j'], ['365', '1 an'], ['custom', 'Dates…']] as [Range, string][]).map(([k, l]) =>
            <button key={k} className={'chip' + (f.range === k ? ' on' : '')} onClick={() => setF({ ...f, range: k })}>{l}</button>)}
          {f.range === 'custom' && <>
            <input type="date" value={f.from} onChange={e => setF({ ...f, from: e.target.value })} />
            <input type="date" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} />
          </>}
        </div>
      </div>
      <div className="filter-group">
        <span className="muted small">Résultats</span>
        <div className="chips">
          <button className={'chip' + (f.mode === 'be' ? ' on' : '')} onClick={() => setF({ ...f, mode: 'be' })}>Avec BE</button>
          <button className={'chip' + (f.mode === 'sansbe' ? ' on' : '')} onClick={() => setF({ ...f, mode: 'sansbe' })}>Sans BE</button>
        </div>
      </div>
    </div>
  )
}
