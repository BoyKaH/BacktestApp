import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { byTradeOrder, createTrade, deleteTrade, listFields, listTrades, peekFields, peekTrades, primeTrades, updateTrade, type TradeInput } from '../lib/api'
import { useSessions } from '../lib/activeSession'
import type { Field, Trade } from '../lib/types'
import { TradeForm } from '../components/TradeForm'
import { TradesTable } from '../components/TradesTable'
import { rObtenu } from '../lib/r'
import { computeStats } from '../lib/stats'
import { pct, rf, tone } from '../lib/format'
import { Roll } from '../components/Roll'
import { flySlip, type Slip } from '../lib/landing'
import { explain } from '../lib/errors'
import { missingOf } from '../lib/incomplete'
import { useMode } from '../lib/mode'
import { scrollBehavior } from '../lib/motion'

export function SaisiePage() {
  const { sessions, activeId, loaded: sessionsLoaded } = useSessions()
  // Backtest : une observation (féminin) ; journal : un trade (masculin).
  const journal = useMode() === 'journal'
  const Obs = journal ? 'Trade' : 'Observation', obs = journal ? 'trade' as const : 'observation' as const, e = journal ? '' : 'e'
  const ids = useMemo(() => (activeId ? [activeId] : []), [activeId])
  const [fields, setFields] = useState<Field[]>(() => peekFields() ?? [])
  const [trades, setTrades] = useState<Trade[]>(() => peekTrades(ids) ?? [])
  const [loaded, setLoaded] = useState(() => Boolean(peekFields() && peekTrades(ids)))
  const [editing, setEditing] = useState<Trade | null>(null)
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const [onlyTodo, setOnlyTodo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [flashId, setFlashId] = useState<string | null>(null)
  const flashTimer = useRef<number | undefined>(undefined)
  const undoTimer = useRef<number | undefined>(undefined)
  const [undo, setUndo] = useState<{ n: number; trade: Trade } | null>(null)
  const [landing, setLanding] = useState<{ id: string; slip: Slip; from: DOMRect } | null>(null)
  // Après une modification, on revient au trade dans la liste : le pointeur et le clavier ne perdent pas leur place.
  const origin = useRef<string | null>(null)
  const [back, setBack] = useState<string | null>(null)
  const undoBtn = useRef<HTMLButtonElement>(null)

  const reload = useCallback(async () => {
    const [f, t] = await Promise.all([listFields(), listTrades(ids)])
    setFields(f)
    setTrades(t)
    setLoaded(true)
  }, [ids])

  // Ce qui est déjà en mémoire s'affiche tout de suite ; la relecture corrige ensuite.
  useEffect(() => {
    setEditing(null)
    setStatus(null)
    setUndo(null)
    setOnlyTodo(false)
    const f = peekFields(), t = peekTrades(ids)
    if (f) setFields(f)
    if (t) setTrades(t)
    setLoaded(Boolean(f && t))
    reload().catch(e => setError(explain('charger les trades de la session', e)))
  }, [reload, ids])

  // La liste locale suit chaque écriture : pas de relecture complète entre deux trades.
  function commit(next: Trade[]) {
    setTrades(next)
    primeTrades(ids, next)
  }

  useEffect(() => () => { window.clearTimeout(flashTimer.current); window.clearTimeout(undoTimer.current) }, [])

  // Avant l'envol de la fiche : la ligne doit être à l'écran pour la recevoir.
  useLayoutEffect(() => {
    if (!back) return
    const row = document.querySelector(`.trades tr[data-id="${back}"]`)
    const target = row?.querySelector<HTMLElement>('[data-edit]') ?? document.getElementById('obs-table-title')
    ;(row ?? target)?.scrollIntoView({ block: 'center' })
    target?.focus({ preventScroll: true })
    setBack(null)
  }, [back])

  useEffect(() => { if (undo) undoBtn.current?.focus({ preventScroll: true }) }, [undo])

  // Une fois la nouvelle ligne rendue, la fiche s'envole du bouton vers elle.
  useLayoutEffect(() => {
    if (!landing) return
    flySlip(landing.slip, landing.from, document.querySelector(`.trades tr[data-id="${landing.id}"]`), document.querySelector('.obs-no'))
    setLanding(null)
  }, [landing])

  const session = sessions.find(s => s.id === activeId)
  const visibleFields = useMemo(() => fields.filter(f => f.active), [fields])

  if (!session && !sessionsLoaded) return <div className="saisie" aria-busy="true" />
  if (!session) {
    return <div className="page"><div className="card">Crée ou active une session dans l'onglet <Link to="/sessions">Sessions</Link> pour saisir des trades.</div></div>
  }

  const editIndex = editing ? trades.findIndex(t => t.id === editing.id) : -1
  const obsNo = editIndex >= 0 ? editIndex + 1 : trades.length + 1
  const todo = journal ? trades.filter(t => missingOf(t, visibleFields).length > 0).length : 0

  async function submit(t: TradeInput, id: string | null) {
    const from = document.querySelector('.resultat .submit')?.getBoundingClientRect() ?? null
    let saved: Trade
    let n: number
    if (id) {
      saved = await updateTrade(id, t)
      commit(trades.map(x => (x.id === id ? saved : x)).sort(byTradeOrder))
      n = editIndex + 1
      setBack(id)
    } else {
      saved = await createTrade(t)
      commit([...trades, saved].sort(byTradeOrder))
      n = trades.length + 1
    }
    setEditing(null)
    const r = rObtenu(saved)
    setStatus(`${Obs} n° ${n} ${id ? 'modifié' + e : 'enregistré' + e}${r === null ? '' : ' · ' + rf(r)}`)
    setFlashId(saved.id)
    window.clearTimeout(flashTimer.current)
    flashTimer.current = window.setTimeout(() => setFlashId(null), 2400)
    if (from) setLanding({ id: saved.id, from, slip: { no: n, direction: saved.direction, outcome: saved.outcome, label: journal ? (r === null ? 'À noter' : r > 0 ? 'Gain' : r < 0 ? 'Perte' : 'BE') : undefined, r: r === null ? null : rf(r), tone: tone(r) } })
  }

  // Suppression sans boîte de dialogue : c'est fait tout de suite, et « Annuler » la recrée pendant 10 s.
  async function remove(t: Trade) {
    const n = trades.findIndex(x => x.id === t.id) + 1
    try {
      await deleteTrade(t.id)
      if (editing?.id === t.id) setEditing(null)
      commit(trades.filter(x => x.id !== t.id))
      setStatus(null)
      setError(null)
      window.clearTimeout(undoTimer.current)
      setUndo({ n, trade: t })
      undoTimer.current = window.setTimeout(() => setUndo(null), 10000)
    } catch (err) { setError(explain(`supprimer ${journal ? 'le trade' : "l'observation"}`, err)) }
  }

  async function restore() {
    if (!undo) return
    const { id: _id, created_at: _at, ...input } = undo.trade
    window.clearTimeout(undoTimer.current)
    setUndo(null)
    try {
      const restored = await createTrade(input)
      commit([...trades, restored].sort(byTradeOrder))
      setStatus(`${Obs} du ${undo.trade.trade_date.split('-').reverse().join('/')} rétabli${e}`)
      setFlashId(restored.id)
      setBack(restored.id)
      window.clearTimeout(flashTimer.current)
      flashTimer.current = window.setTimeout(() => setFlashId(null), 2400)
    } catch (err) { setError(explain(`rétablir ${journal ? 'le trade' : "l'observation"}`, err)) }
  }

  function startEdit(t: Trade, key: string | null) {
    setStatus(null)
    origin.current = t.id
    setFocusKey(key)
    setEditing(t)
  }

  function cancelEdit() {
    setEditing(null)
    setBack(origin.current)
  }

  return (
    <div className="saisie">
      <header className="measure">
        <div className="obs">
          <h1 className="obs-title">
            {editing ? 'Modification · ' : ''}{Obs} <span className="obs-no">n° {loaded ? <Roll value={String(obsNo)} /> : '…'}</span>
          </h1>
          <p className="obs-session">{journal && 'Journal · '}{session.name}</p>
          <p className="status" role="status">{status}</p>
        </div>
        <SessionMeasures trades={trades} loaded={loaded} />
      </header>

      {todo > 0 && (
        <button type="button" className="todo-bar" aria-pressed={onlyTodo}
          onClick={() => {
            const next = !onlyTodo
            setOnlyTodo(next)
            if (next) requestAnimationFrame(() => document.getElementById('obs-table-title')?.scrollIntoView({ block: 'start', behavior: scrollBehavior() }))
          }}>
          <b>{todo} trade{todo > 1 ? 's' : ''} à compléter</b>
          <span>{onlyTodo ? 'Revoir tous les trades' : 'Les afficher seuls'}</span>
        </button>
      )}

      {error && <p className="error" role="alert">{error}</p>}

      <TradeForm fields={visibleFields} sessionId={session.id} sessionName={session.name}
        lastTrade={trades.length ? trades[trades.length - 1] : null}
        editing={editing} focusKey={focusKey} onSubmit={submit} onCancelEdit={cancelEdit} />

      <section className="observations" aria-labelledby="obs-table-title">
        <h2 id="obs-table-title" className="sec-title" tabIndex={-1}>{Obs}s de la session</h2>
        <TradesTable key={session.id} noun={obs} onlyTodo={onlyTodo && todo > 0} onComplete={startEdit} trades={trades} fields={visibleFields} editingId={editing?.id ?? null} flashId={flashId}
          onEdit={t => startEdit(t, null)} onDelete={remove} />
      </section>

      {/* Toujours à l'écran : la croix peut être touchée tout en bas d'une longue liste. */}
      <div className="toast-zone" role="status">
        {undo && <p className="toast">{Obs} n° {undo.n} supprimé{e}. <button ref={undoBtn} type="button" className="link" onClick={restore}>Annuler la suppression</button></p>}
      </div>
    </div>
  )
}

// Les chiffres de la session, chacun avec le n sur lequel il repose.
function SessionMeasures({ trades, loaded }: { trades: Trade[]; loaded: boolean }) {
  const s = useMemo(() => computeStats(trades, 'be'), [trades])
  const unresolved = s.total - s.counted
  const wl = s.wins + s.losses
  if (!loaded) return <dl className="measures" aria-busy="true"><div><dt>Trades résolus</dt><dd>…</dd></div></dl>
  return (
    <dl className="measures">
      <div>
        <dt>Trades résolus</dt>
        <dd>n = <Roll value={String(s.counted)} />{unresolved > 0 && <span className="meas-ci"> · {unresolved} non résolu{unresolved > 1 ? 's' : ''}</span>}</dd>
      </div>
      <div>
        <dt>Net</dt>
        <dd className={tone(s.netR)}>{s.counted ? <Roll value={rf(s.netR)} /> : '—'}</dd>
      </div>
      <div>
        <dt>Win rate hors BE</dt>
        <dd>
          <Roll value={pct(s.winRate)} />
          {s.wrLow !== null && s.wrHigh !== null && (
            <span className="meas-ci"> · n = {wl} · [{Math.round(s.wrLow * 100)}–{Math.round(s.wrHigh * 100)} %]</span>
          )}
        </dd>
      </div>
      <div>
        <dt>Expectancy</dt>
        <dd className={tone(s.expectancy)}><Roll value={rf(s.expectancy)} /></dd>
      </div>
    </dl>
  )
}
