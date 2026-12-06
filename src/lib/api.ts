import { supabase } from './supabase'
import type { CustomValue, Field, Session, Trade } from './types'
import { ICT_TEMPLATE } from './template'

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
  return check(await supabase.from('sessions').select('*').order('created_at', { ascending: false }))
}
export async function createSession(name: string, description: string | null): Promise<Session> {
  return check(await supabase.from('sessions').insert({ name, description }).select().single())
}
export async function updateSession(id: string, patch: Partial<Pick<Session, 'name' | 'description' | 'archived'>>) {
  check(await supabase.from('sessions').update(patch).eq('id', id))
}
export async function deleteSession(id: string) {
  forgetTrades()
  check(await supabase.from('sessions').delete().eq('id', id))
}
export interface SessionCount { n: number; tp: number; sl: number; be: number }
export async function countTradesBySession(): Promise<Record<string, SessionCount>> {
  const rows = await fetchAll<{ session_id: string; outcome: string }>((a, z) => supabase.from('trades').select('session_id, outcome').order('id').range(a, z))
  const counts: Record<string, SessionCount> = {}
  for (const r of rows) {
    const c = counts[r.session_id] ??= { n: 0, tp: 0, sl: 0, be: 0 }
    c.n++
    if (r.outcome === 'TP') c.tp++
    else if (r.outcome === 'SL') c.sl++
    else if (r.outcome === 'BE') c.be++
  }
  return remember('counts', counts)
}

// Colonnes
export async function listFields(): Promise<Field[]> {
  return remember('fields', check(await supabase.from('fields').select('*').order('position')) as Field[])
}
export async function createField(f: Omit<Field, 'id'>): Promise<Field> {
  memo.delete('fields')
  return check(await supabase.from('fields').insert(f).select().single())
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
  const rows = ICT_TEMPLATE.map((f, i) => ({ ...f, required: false, active: true, position: startPosition + i }))
  check(await supabase.from('fields').insert(rows))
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
export async function createTrade(t: TradeInput): Promise<Trade> {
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
  forgetTrades()
  const rows = await fetchAll<Pick<Trade, 'id' | 'custom'>>((a, z) => supabase.from('trades').select('id, custom').order('id').range(a, z))
  for (const r of rows) {
    const v = r.custom[fieldId]
    let next: CustomValue | undefined
    if (v === from) next = to
    else if (Array.isArray(v) && v.includes(from)) next = v.map(x => (x === from ? to : x))
    if (next !== undefined) check(await supabase.from('trades').update({ custom: { ...r.custom, [fieldId]: next } }).eq('id', r.id))
  }
}
