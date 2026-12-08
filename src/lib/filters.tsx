import { useEffect, useMemo, useRef, useState } from 'react'
import { buildDimensions, toiDimensions, type Dimension } from './breakdown'
import { useToi } from './toi'
import { listLabel, tagsOf, useLists } from './lists'
import { listFields, listTrades, peekFields, peekTrades } from './api'
import { explain } from './errors'
import { nTrades } from './format'
import { XIcon } from '../components/Icons'
import { useSessions } from './activeSession'
import type { RMode } from './stats'
import { getMode, modeKey } from './mode'
import type { Field, Trade } from './types'

// Filtres partagés entre Dashboard et Analyse (mémorisés dans le navigateur).
const KEY = 'backtestapp.dashboard'
export type Range = 'all' | '30' | '90' | '365' | 'custom'
/** `active` : la session active au moment du choix. Si elle change ensuite en haut, la sélection la suit. */
export interface Filters { sessionIds: string[]; range: Range; from: string; to: string; mode: RMode; criteria?: Record<string, string[]>; active?: string | null }

const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('sv-SE') }

function load(): Filters | null {
  try { return JSON.parse(localStorage.getItem(modeKey(KEY)) ?? 'null') } catch { return null }
}

export function useTradeFilters() {
  const { sessions, activeId, loaded: sessionsLoaded } = useSessions()
  const [f, setFilters] = useState<Filters>(() => load() ?? { sessionIds: [], range: 'all', from: '', to: '', mode: 'be' })
  const setF = (next: Filters) => setFilters(next.sessionIds === f.sessionIds ? next : { ...next, active: activeId })
  const [error, setError] = useState<string | null>(null)

  const sessionIds = useMemo(() => {
    const valid = f.active === activeId ? f.sessionIds.filter(id => sessions.some(s => s.id === id)) : []
    return valid.length ? valid : activeId ? [activeId] : []
  }, [f.sessionIds, f.active, sessions, activeId])

  // Données déjà lues : la page s'affiche aussitôt, la relecture suit en arrière-plan.
  const [trades, setTrades] = useState<Trade[]>(() => peekTrades(sessionIds) ?? [])
  const [fields, setFields] = useState<Field[]>(() => peekFields() ?? [])
  const [loading, setLoading] = useState(() => !peekTrades(sessionIds))

  useEffect(() => { localStorage.setItem(modeKey(KEY), JSON.stringify(f)) }, [f])
  useEffect(() => { listFields().then(setFields).catch(e => setError(explain('charger les colonnes', e))) }, [])
  useEffect(() => {
    const cached = peekTrades(sessionIds)
    if (cached) setTrades(cached)
    setLoading(!cached)
    let live = true // une réponse arrivée après un changement de sélection est ignorée
    listTrades(sessionIds).then(t => { if (live) { setTrades(t); setError(null) } })
      .catch(e => { if (live) setError(explain('charger les trades', e)) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [sessionIds])

  const lists = useLists()
  const toi = useToi()
  const dims = useMemo(() => {
    const d = buildDimensions(fields.filter(x => x.active), id => { const k = lists.tags[id]; return k ? { values: tagsOf(lists, id), label: listLabel(lists, k) } : null })
    // Les macros se lisent juste après l'heure.
    const at = d.findIndex(x => x.key === 'hour') + 1
    return [...d.slice(0, at), ...toiDimensions(toi), ...d.slice(at)]
  }, [fields, lists, toi])

  const inPeriod = useMemo(() => {
    let from = '', to = ''
    if (f.range === 'custom') { from = f.from; to = f.to }
    else if (f.range !== 'all') from = daysAgo(Number(f.range))
    return trades.filter(t => (!from || t.trade_date >= from) && (!to || t.trade_date <= to))
  }, [trades, f])

  const filtered = useMemo(() => applyCriteria(inPeriod, f.criteria, dims), [inPeriod, f.criteria, dims])

  return { f, setF, sessionIds, trades: filtered, totalInPeriod: inPeriod.length, periodTrades: inPeriod, dims, fields, loading: loading || !sessionsLoaded, error }
}

// Critères : OU entre les valeurs d'un même critère, ET entre critères.
// `skip` : un critère à ignorer (celui qu'on compare, pour en voir toutes les valeurs).
export function applyCriteria(trades: Trade[], criteria: Filters['criteria'], dims: Dimension[], skip?: string): Trade[] {
  const active = Object.entries(criteria ?? {}).filter(([k, v]) => v.length && k !== skip)
    .map(([k, v]) => [dims.find(d => d.key === k), new Set(v)] as const).filter(([d]) => d)
  if (!active.length) return trades
  return trades.filter(t => active.every(([d, set]) => d!.values(t).some(v => set.has(v))))
}

export function FiltersBar({ f, setF, sessionIds, dims, trades, totalInPeriod, periodTrades }: Pick<ReturnType<typeof useTradeFilters>, 'f' | 'setF' | 'sessionIds' | 'dims' | 'trades' | 'totalInPeriod' | 'periodTrades'>) {
  const { sessions } = useSessions()
  const shown = sessions.filter(x => !x.archived || sessionIds.includes(x.id))
  function toggleSession(id: string) {
    const next = sessionIds.includes(id) ? sessionIds.filter(x => x !== id) : [...sessionIds, id]
    setF({ ...f, sessionIds: next.length ? next : sessionIds })
  }
  // Téléphone : les filtres sont repliés pour que les chiffres arrivent tout de suite.
  const [unfolded, setUnfolded] = useState(false)
  const active = Object.entries(f.criteria ?? {}).flatMap(([k, v]) => {
    const d = v.length ? dims.find(x => x.key === k) : undefined
    return d ? [`${d.label} : ${v.join(', ')}`] : []
  })
  return (
    <div className={'filters' + (unfolded ? ' unfolded' : '')}>
      <button type="button" className="filters-toggle" aria-expanded={unfolded} onClick={() => setUnfolded(!unfolded)}>
        {unfolded ? 'Masquer les filtres' : 'Filtres'}
        {!unfolded && <span className="muted"> · {sessionIds.length} session{sessionIds.length > 1 ? 's' : ''} · {{ all: 'tout', '30': '30 j', '90': '90 j', '365': '1 an', custom: 'dates choisies' }[f.range]}{f.mode === 'sansbe' ? ' · sans BE' : ''}{active.map(a => ' · ' + a).join('')}</span>}
      </button>
      <div className="filter-group">
        <span className="muted small">Sessions</span>
        <div className="chips">
          {shown.map(x => {
            const last = sessionIds.length === 1 && sessionIds[0] === x.id
            return <button key={x.id} className={'chip' + (sessionIds.includes(x.id) ? ' on' : '')} aria-pressed={sessionIds.includes(x.id)}
              aria-disabled={last || undefined} title={last ? 'Au moins une session doit rester sélectionnée' : undefined}
              onClick={() => { if (!last) toggleSession(x.id) }}>{x.name}</button>
          })}
          {shown.length > 1 && <button className="chip ghost-chip" onClick={() => setF({ ...f, sessionIds: shown.map(x => x.id) })}>Toutes</button>}
        </div>
      </div>
      <div className="filter-group">
        <span className="muted small">Période</span>
        <div className="chips">
          {([['all', 'Tout'], ['30', '30 j'], ['90', '90 j'], ['365', '1 an'], ['custom', 'Dates…']] as [Range, string][]).map(([k, l]) =>
            <button key={k} className={'chip' + (f.range === k ? ' on' : '')} aria-pressed={f.range === k} onClick={() => setF({ ...f, range: k })}>{l}</button>)}
          {f.range === 'custom' && <>
            <input type="date" value={f.from} onChange={e => setF({ ...f, from: e.target.value })} />
            <input type="date" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} />
          </>}
        </div>
      </div>
      {getMode() === 'backtest' && <div className="filter-group">
        <span className="muted small">Résultats</span>
        <div className="chips">
          <button className={'chip' + (f.mode === 'be' ? ' on' : '')} aria-pressed={f.mode === 'be'} onClick={() => setF({ ...f, mode: 'be' })}>Avec BE</button>
          <button className={'chip' + (f.mode === 'sansbe' ? ' on' : '')} aria-pressed={f.mode === 'sansbe'} onClick={() => setF({ ...f, mode: 'sansbe' })}>Sans BE</button>
        </div>
      </div>}
      <CriteriaFilter f={f} setF={setF} dims={dims} shown={trades.length} total={totalInPeriod} periodTrades={periodTrades} />
    </div>
  )
}

function CriteriaFilter({ f, setF, dims, shown, total, periodTrades }: { f: Filters; setF: (f: Filters) => void; dims: Dimension[]; shown: number; total: number; periodTrades: Trade[] }) {
  const [open, setOpen] = useState(false)
  const [dimKey, setDimKey] = useState<string>('')
  const ref = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const select = useRef<HTMLSelectElement>(null)
  const close = () => { setOpen(false); trigger.current?.focus() }
  useEffect(() => { if (open) select.current?.focus() }, [open])
  const criteria = f.criteria ?? {}
  const active = Object.entries(criteria).filter(([k, v]) => v.length && dims.some(d => d.key === k))

  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('mousedown', away)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', key) }
  }, [open])

  const setValues = (k: string, v: string[]) => setF({ ...f, criteria: { ...criteria, [k]: v } })
  const dim = dims.find(d => d.key === dimKey) ?? dims[0]
  const sel = dim ? criteria[dim.key] ?? [] : []

  return (
    <div className="filter-group criteria-group" ref={ref}>
      <span className="muted small">Critères{active.length > 0 && ` · ${nTrades(shown)} sur ${total}`}</span>
      <div className="chips">
        {active.map(([k, v]) => {
          const d = dims.find(x => x.key === k)!
          return (
            <span key={k} className="pill">
              <button className="pill-main" onClick={() => { setDimKey(k); setOpen(true) }}><span className="muted">{d.label} :</span> {v.join(', ')}</button>
              <button className="pill-x" aria-label={`Retirer le filtre ${d.label}`} onClick={() => setValues(k, [])}><XIcon /></button>
            </span>
          )
        })}
        <button ref={trigger} className="chip ghost-chip" aria-expanded={open} onClick={() => setOpen(!open)}>+ Filtrer</button>
        {active.length > 1 && <button className="chip link-chip" onClick={() => setF({ ...f, criteria: {} })}>Tout effacer</button>}
      </div>
      {open && dim && (
        <div className="crit-pop">
          <label>Critère
            <select ref={select} value={dim.key} onChange={e => setDimKey(e.target.value)}>
              {dims.map(d => <option key={d.key} value={d.key}>{d.label}{(criteria[d.key] ?? []).length ? ' •' : ''}</option>)}
            </select>
          </label>
          <div className="chips">
            {valuesFor(dim, periodTrades, sel).map(v => (
              <button key={v} className={'chip' + (sel.includes(v) ? ' on' : '')} aria-pressed={sel.includes(v)}
                onClick={() => setValues(dim.key, sel.includes(v) ? sel.filter(x => x !== v) : [...sel, v])}>{v}</button>
            ))}
          </div>
          <div className="crit-foot">
            <span className="muted small">Plusieurs valeurs = l'une OU l'autre. Plusieurs critères = tous à la fois.</span>
            <button className="primary" onClick={close}>OK</button>
          </div>
        </div>
      )}
    </div>
  )
}

// Valeurs proposées : celles de la liste + celles présentes dans les trades.
// Heure et R target : seulement celles présentes.
function valuesFor(d: Dimension, trades: Trade[], selected: string[]) {
  const present = new Set(trades.flatMap(t => d.values(t)))
  const fromList = d.key === 'hour' || d.key === 'r_target' ? [] : d.order
  const all = new Set([...fromList, ...present, ...selected])
  const rank = (v: string) => { const i = d.order.indexOf(v); return v === 'Non renseigné' ? 1e9 : i < 0 ? 1e6 : i }
  return [...all].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'fr', { numeric: true }))
}
