import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { editKey, hasEditDraft, writeDraft } from '../lib/drafts'
import { byTradeOrder, createTrade, deleteTrade, listFields, listTrades, peekFields, peekTrades, primeTrades, updateTrade, type TradeInput } from '../lib/api'
import { useSessions } from '../lib/activeSession'
import type { Field, Trade } from '../lib/types'
import { TradeForm } from '../components/TradeForm'
import { TradesTable } from '../components/TradesTable'
import { ResumePoint } from '../components/ResumePoint'
import { rObtenu } from '../lib/r'
import { computeStats } from '../lib/stats'
import { dateFr, pct, rf, tone } from '../lib/format'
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
  const [dropping, setDropping] = useState<string | null>(null)   // modification laissée en plan : abandon demandé une fois
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const [onlyTodo, setOnlyTodo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [flashId, setFlashId] = useState<string | null>(null)
  const flashTimer = useRef<number | undefined>(undefined)
  const noticeTimer = useRef<number | undefined>(undefined)
  const undoTimers = useRef(new Map<string, number>())
  // Chaque suppression garde sa propre annulation.
  const [undos, setUndos] = useState<{ n: number; trade: Trade }[]>([])
  const [notice, setNotice] = useState<string | null>(null)    // confirmation à portée de pouce, au téléphone
  const [failed, setFailed] = useState<{ msg: string; retry: () => void } | null>(null)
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
    setUndos([])
    setNotice(null)
    setFailed(null)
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

  useEffect(() => {
    const timers = undoTimers.current
    return () => { window.clearTimeout(flashTimer.current); window.clearTimeout(noticeTimer.current); timers.forEach(t => window.clearTimeout(t)) }
  }, [])

  // Avant l'envol de la fiche : la ligne doit être à l'écran pour la recevoir.
  useLayoutEffect(() => {
    if (!back) return
    const row = document.querySelector(`.trades tr[data-id="${back}"]`)
    const target = row?.querySelector<HTMLElement>('[data-edit]') ?? document.getElementById('obs-table-title')
    ;(row ?? target)?.scrollIntoView({ block: 'center' })
    target?.focus({ preventScroll: true })
    setBack(null)
  }, [back])

  const lastUndo = undos[undos.length - 1]?.trade.id
  useEffect(() => { if (lastUndo) undoBtn.current?.focus({ preventScroll: true }) }, [lastUndo])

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
  const todoOnly = onlyTodo && todo > 0
  const pending = trades.filter(t => t.id !== editing?.id && hasEditDraft(t))
  // « Où j'en étais » : le dernier trade saisi, quelle que soit sa date.
  const here = trades.filter(t => t.session_id === session.id)
  const lastEntered = here.reduce<Trade | null>((a, t) => (!a || t.created_at > a.created_at ? t : a), null)
  const contracts = [...new Set(here.map(t => t.contract).filter((c): c is string => !!c))].sort()

  async function submit(t: TradeInput, id: string | null) {
    const from = document.querySelector('.resultat .submit')?.getBoundingClientRect() ?? null
    let saved: Trade
    let n: number
    if (id) {
      saved = await updateTrade(id, t)
      const next = trades.map(x => (x.id === id ? saved : x)).sort(byTradeOrder)
      commit(next)
      n = next.findIndex(x => x.id === saved.id) + 1
      setBack(id)
    } else {
      saved = await createTrade(t)
      // Un trade daté dans le passé prend son rang à lui, pas le dernier.
      const next = [...trades, saved].sort(byTradeOrder)
      commit(next)
      n = next.findIndex(x => x.id === saved.id) + 1
    }
    setEditing(null)
    const r = rObtenu(saved)
    say(`${Obs} n° ${n} ${id ? 'modifié' + e : 'enregistré' + e}${r === null ? '' : ' · ' + rf(r)}`)
    flash(saved.id)
    if (from) setLanding({ id: saved.id, from, slip: { no: n, direction: saved.direction, outcome: saved.outcome, label: journal ? (r === null ? 'À noter' : r > 0 ? 'Gain' : r < 0 ? 'Perte' : 'BE') : undefined, r: r === null ? null : rf(r), tone: tone(r) } })
  }

  function say(msg: string) {
    setStatus(msg)
    setNotice(msg)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), 4000)
  }

  function flash(id: string) {
    setFlashId(id)
    window.clearTimeout(flashTimer.current)
    flashTimer.current = window.setTimeout(() => setFlashId(null), 2400)
  }

  function dropUndo(id: string) {
    window.clearTimeout(undoTimers.current.get(id))
    undoTimers.current.delete(id)
    setUndos(u => u.filter(x => x.trade.id !== id))
  }

  // La liste a pu changer depuis le clic : on part toujours de son dernier état.
  function patch(fn: (list: Trade[]) => Trade[]) {
    setTrades(list => { const next = fn(list); primeTrades(ids, next); return next })
  }

  // Suppression sans boîte de dialogue : c'est fait tout de suite, et « Annuler » la recrée pendant 10 s.
  async function remove(t: Trade) {
    const n = trades.findIndex(x => x.id === t.id) + 1
    setFailed(null)
    try {
      await deleteTrade(t.id)
      if (editing?.id === t.id) setEditing(null)
      patch(list => list.filter(x => x.id !== t.id))
      setStatus(null)
      setNotice(null)
      setUndos(u => [...u, { n, trade: t }])
      undoTimers.current.set(t.id, window.setTimeout(() => dropUndo(t.id), 10000))
    } catch (err) { setFailed({ msg: explain(`supprimer ${journal ? 'le trade' : "l'observation"}`, err), retry: () => { void remove(t) } }) }
  }

  async function restore(trade: Trade) {
    const { id: _id, ...input } = trade
    dropUndo(trade.id)
    setFailed(null)
    try {
      const restored = await createTrade(input)
      patch(list => [...list, restored].sort(byTradeOrder))
      say(`${Obs} du ${dateFr(trade.trade_date)} rétabli${e}`)
      flash(restored.id)
      setBack(restored.id)
    } catch (err) { setFailed({ msg: explain(`rétablir ${journal ? 'le trade' : "l'observation"}`, err), retry: () => { void restore(trade) } }) }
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
          {!journal && lastEntered && (
            <p className="resume">
              Tu en étais {lastEntered.contract && <>sur <b className="num">{lastEntered.contract}</b>, </>}
              au <span className="num">{dateFr(lastEntered.trade_date)}</span>{lastEntered.trade_time && <> à <span className="num">{lastEntered.trade_time.slice(0, 5)}</span></>}
            </p>
          )}
          {!journal && <ResumePoint session={session} lastTrade={lastEntered} />}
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

      {pending.map(t => (
        <p key={t.id} className="draft-note">
          Modification non enregistrée : {obs} n° {trades.indexOf(t) + 1} du {dateFr(t.trade_date)}
          <button type="button" className="link" onClick={() => { setDropping(null); startEdit(t, null) }}>Reprendre</button>
          <button type="button" className="link" onClick={() => {
            if (dropping !== t.id) return setDropping(t.id)
            writeDraft(editKey(t.id), null)
            setDropping(null)
          }}>{dropping === t.id ? 'Confirmer l’abandon' : 'Abandonner'}</button>
        </p>
      ))}

      <TradeForm fields={visibleFields} sessionId={session.id} sessionName={session.name}
        lastTrade={lastEntered} contracts={contracts} editingNo={editIndex >= 0 ? editIndex + 1 : null}
        editing={editing} focusKey={focusKey} onSubmit={submit} onCancelEdit={cancelEdit} />

      <section className="observations" aria-labelledby="obs-table-title">
        <div className="sec-head">
          <h2 id="obs-table-title" className="sec-title" tabIndex={-1}>{todoOnly ? `${todo} trade${todo > 1 ? 's' : ''} à compléter` : `${Obs}s de la session`}</h2>
          {todoOnly && <button type="button" className="quiet" onClick={() => setOnlyTodo(false)}>Tout revoir</button>}
        </div>
        <TradesTable key={session.id} noun={obs} onlyTodo={todoOnly} onComplete={startEdit} trades={trades} fields={visibleFields} editingId={editing?.id ?? null} flashId={flashId}
          onEdit={t => startEdit(t, null)} onDelete={remove} />
      </section>

      {/* Toujours à l'écran : la croix peut être touchée tout en bas d'une longue liste. */}
      <div className="toast-zone" role="status">
        {/* Au téléphone, l'en-tête est hors de vue après l'enregistrement : la confirmation revient ici. */}
        {notice && <p className="toast saved" aria-hidden="true">{notice}</p>}
        {failed && <p className="toast failed">{failed.msg} <button type="button" className="link" onClick={failed.retry}>Réessayer</button> <button type="button" className="link" onClick={() => setFailed(null)}>Fermer</button></p>}
        {undos.map((u, i) => (
          <p key={u.trade.id} className="toast">{Obs} n° {u.n} supprimé{e}. <button ref={i === undos.length - 1 ? undoBtn : undefined} type="button" className="link" onClick={() => restore(u.trade)}>Annuler la suppression</button></p>
        ))}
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
        <dd className={tone(s.expectancy)}>
          <Roll value={rf(s.expectancy)} />
          {s.expLow !== null && <span className="meas-ci"> · n = {s.counted} · [{rf(s.expLow)} à {rf(s.expHigh)}]</span>}
        </dd>
      </div>
    </dl>
  )
}
