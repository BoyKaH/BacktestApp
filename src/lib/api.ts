import { rewriteDrafts } from './drafts'
import { TAG_SEP } from './grid'
import { supabase } from './supabase'
import type { CustomValue, Field, Session, Trade } from './types'
import { ICT_TEMPLATE } from './template'
import { getMode, onModeChange } from './mode'

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

// Mémoire de la dernière lecture : une page déjà vue s'affiche tout de suite
// avec ces données, puis se met à jour quand la relecture revient.
// Toute écriture vide la mémoire qu'elle rend fausse.
const memo = new Map<string, unknown>()
const tradesKey = (ids: string[]) => 'trades:' + [...ids].sort().join(',')
export const peekFields = () => memo.get('fields') as Field[] | undefined
export const peekTrades = (ids: string[]) => memo.get(tradesKey(ids)) as Trade[] | undefined
export const peekCounts = () => memo.get('counts') as Record<string, SessionCount> | undefined
/** Après une écriture déjà reflétée à l'écran, garde la liste à jour pour la prochaine visite. */
export function primeTrades(ids: string[], trades: Trade[]) { forgetTrades(); memo.set(tradesKey(ids), trades) }
function forgetTrades() { for (const k of [...memo.keys()]) if (k.startsWith('trades:') || k === 'counts') memo.delete(k) }
function remember<T>(key: string, value: T): T { memo.set(key, value); return value }
// Changer de carnet (backtest / journal) : rien de l'autre ne doit s'afficher, même un instant.
onModeChange(() => memo.clear())

// Supabase renvoie au plus 1 000 lignes par requête : on lit par pages
// pour que les stats et les comptes ne soient jamais tronqués en silence.
const PAGE = 1000
type Res<T> = { data: T[] | null; error: { message: string } | null }
async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<Res<T>>): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += PAGE) {
    const rows = check(await page(from, from + PAGE - 1))
    out.push(...rows)
    if (rows.length < PAGE) return out
  }
}

// Sessions
export async function listSessions(): Promise<Session[]> {
  return check(await supabase.from('sessions').select('*').eq('mode', getMode()).order('created_at', { ascending: false }))
}
export async function createSession(name: string, description: string | null): Promise<Session> {
  return check(await supabase.from('sessions').insert({ name, description, mode: getMode() }).select().single())
}
export async function updateSession(id: string, patch: Partial<Pick<Session, 'name' | 'description' | 'archived' | 'resume_date' | 'resume_time' | 'resume_note'>>) {
  check(await supabase.from('sessions').update(patch).eq('id', id))
}
export async function deleteSession(id: string) {
  forgetTrades()
  check(await supabase.from('sessions').delete().eq('id', id))
}
/** `last` : le dernier trade saisi, pour retrouver où l'on en était. */
export interface SessionCount { n: number; tp: number; sl: number; be: number; last?: Pick<Trade, 'trade_date' | 'contract' | 'created_at'> }
export async function countTradesBySession(): Promise<Record<string, SessionCount>> {
  // Toutes les colonnes : nommer « contract » échouerait tant qu'elle n'existe pas en base.
  const rows = await fetchAll<Trade>((a, z) => supabase.from('trades').select('*').order('id').range(a, z))
  const counts: Record<string, SessionCount> = {}
  for (const r of rows) {
    const c = counts[r.session_id] ??= { n: 0, tp: 0, sl: 0, be: 0 }
    c.n++
    if (!c.last || r.created_at > c.last.created_at) c.last = { trade_date: r.trade_date, contract: r.contract, created_at: r.created_at }
    if (r.outcome === 'TP') c.tp++
    else if (r.outcome === 'SL') c.sl++
    else if (r.outcome === 'BE') c.be++
  }
  return remember('counts', counts)
}

// Colonnes
export async function listFields(): Promise<Field[]> {
  return remember('fields', check(await supabase.from('fields').select('*').eq('mode', getMode()).order('position')) as Field[])
}
/** Colonnes des deux carnets (les listes communes s'y répercutent partout). */
export async function listAllFields(): Promise<Field[]> {
  return check(await supabase.from('fields').select('*').order('position')) as Field[]
}
export async function createField(f: Omit<Field, 'id'>): Promise<Field> {
  memo.delete('fields')
  return check(await supabase.from('fields').insert({ ...f, mode: getMode() }).select().single())
}
export async function updateField(id: string, patch: Partial<Omit<Field, 'id'>>) {
  memo.delete('fields')
  check(await supabase.from('fields').update(patch).eq('id', id))
}
export async function deleteField(id: string) {
  memo.delete('fields')
  check(await supabase.from('fields').delete().eq('id', id))
}
export async function loadTemplate(startPosition: number) {
  memo.delete('fields')
  const rows = ICT_TEMPLATE.map((f, i) => ({ ...f, required: false, active: true, position: startPosition + i, mode: getMode() }))
  check(await supabase.from('fields').insert(rows))
}
/** Copie dans ce carnet les colonnes de l'autre (sans les trades). Renvoie l'ancien id → le nouveau. */
export async function copyFieldsFrom(from: 'backtest' | 'journal', startPosition: number): Promise<Record<string, string>> {
  memo.delete('fields')
  const src = check(await supabase.from('fields').select('*').eq('mode', from).order('position')) as Field[]
  if (!src.length) return {}
  const rows = src.map((f, i) => ({ label: f.label, type: f.type, options: f.options, exclusive: f.exclusive, required: f.required, active: f.active, position: startPosition + i, mode: getMode() }))
  const made = check(await supabase.from('fields').insert(rows).select('id, position')) as { id: string; position: number }[]
  const byPos = new Map(made.map(m => [m.position, m.id]))
  return Object.fromEntries(src.map((f, i) => [f.id, byPos.get(startPosition + i)!]).filter(([, v]) => v))
}

// Trades
export type TradeInput = Omit<Trade, 'id' | 'created_at'>

export async function listTrades(sessionIds: string[]): Promise<Trade[]> {
  if (sessionIds.length === 0) return []
  return remember(tradesKey(sessionIds), await fetchAll<Trade>((a, z) => supabase.from('trades').select('*').in('session_id', sessionIds)
    .order('trade_date', { ascending: true }).order('trade_time', { ascending: true, nullsFirst: true }).order('created_at').order('id')
    .range(a, z)))
}

// Même ordre que la lecture : date, heure (vide en premier), création, id.
function cmp(a: string | null, b: string | null) { return a === b ? 0 : a === null ? -1 : b === null ? 1 : a < b ? -1 : 1 }
export function byTradeOrder(a: Trade, b: Trade) {
  return cmp(a.trade_date, b.trade_date) || cmp(a.trade_time, b.trade_time) || cmp(a.created_at, b.created_at) || cmp(a.id, b.id)
}
/** `created_at` n'est fourni que pour rétablir un trade supprimé : il garde sa place dans l'ordre de saisie. */
export async function createTrade(t: TradeInput & { created_at?: string }): Promise<Trade> {
  forgetTrades()
  return check(await supabase.from('trades').insert(t).select().single())
}
export async function updateTrade(id: string, t: Partial<TradeInput>): Promise<Trade> {
  forgetTrades()
  return check(await supabase.from('trades').update(t).eq('id', id).select().single())
}
export async function deleteTrade(id: string) {
  forgetTrades()
  check(await supabase.from('trades').delete().eq('id', id))
}

// Quand une valeur de liste est renommée, on met à jour les trades qui l'utilisent.
export async function renameOptionInTrades(fieldId: string, from: string, to: string) {
  await renameOptionsInTrades(fieldId, { [from]: to })
}

/** Renomme plusieurs valeurs d'une colonne en un seul passage sur les trades. */
export async function renameOptionsInTrades(fieldId: string, map: Record<string, string>) {
  const has = (x: string) => Object.prototype.hasOwnProperty.call(map, x)
  // Une valeur avec un sens accolé (« H1 — FVG · Bullish ») suit le renommage de sa base.
  const ren = (x: string) => {
    if (has(x)) return map[x]
    const i = x.lastIndexOf(TAG_SEP)
    return i > 0 && has(x.slice(0, i)) ? map[x.slice(0, i)] + x.slice(i) : x
  }
  await rewriteTrades(custom => {
    const v = custom[fieldId]
    if (typeof v === 'string' && ren(v) !== v) return { ...custom, [fieldId]: ren(v) }
    if (Array.isArray(v) && v.some(x => ren(x) !== x)) return { ...custom, [fieldId]: [...new Set(v.map(ren))] }
    return null
  })
}

type Custom = Record<string, CustomValue>
let rewrites = 0
/** Change dès qu'une réécriture des trades a commencé : les comptes déjà lus sont à relire. */
export const rewriteCount = () => rewrites
/** Lit tous les trades et réécrit ceux dont `fn` renvoie de nouveaux critères. Renvoie le nombre de trades modifiés. */
export async function rewriteTrades(fn: (custom: Custom) => Custom | null): Promise<number> {
  forgetTrades()
  rewrites++
  const rows = await fetchAll<Pick<Trade, 'id' | 'custom'>>((a, z) => supabase.from('trades').select('id, custom').order('id').range(a, z))
  const changes = rows.flatMap(r => { const next = fn(r.custom ?? {}); return next ? [{ id: r.id, next }] : [] })
  // Par paquets : des centaines de trades ne partent pas un à un.
  for (let i = 0; i < changes.length; i += 8) {
    await Promise.all(changes.slice(i, i + 8).map(async c => check(await supabase.from('trades').update({ custom: c.next }).eq('id', c.id))))
  }
  rewriteDrafts(fn)
  return changes.length
}

/** Lecture seule des critères de tous les trades (pour prévoir une conversion). */
export async function listAllCustom(): Promise<Custom[]> {
  const rows = await fetchAll<Pick<Trade, 'id' | 'custom'>>((a, z) => supabase.from('trades').select('id, custom').order('id').range(a, z))
  return rows.map(r => r.custom ?? {})
}
