import { supabase } from './supabase'
import type { CustomValue, Field, Session, Trade } from './types'
import { ICT_TEMPLATE } from './template'

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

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
  return counts
}

// Colonnes
export async function listFields(): Promise<Field[]> {
  return check(await supabase.from('fields').select('*').order('position'))
}
export async function createField(f: Omit<Field, 'id'>): Promise<Field> {
  return check(await supabase.from('fields').insert(f).select().single())
}
export async function updateField(id: string, patch: Partial<Omit<Field, 'id'>>) {
  check(await supabase.from('fields').update(patch).eq('id', id))
}
export async function deleteField(id: string) {
  check(await supabase.from('fields').delete().eq('id', id))
}
export async function loadTemplate(startPosition: number) {
  const rows = ICT_TEMPLATE.map((f, i) => ({ ...f, required: false, active: true, position: startPosition + i }))
  check(await supabase.from('fields').insert(rows))
}

// Trades
export type TradeInput = Omit<Trade, 'id' | 'created_at'>

export async function listTrades(sessionIds: string[]): Promise<Trade[]> {
  if (sessionIds.length === 0) return []
  return fetchAll<Trade>((a, z) => supabase.from('trades').select('*').in('session_id', sessionIds)
    .order('trade_date', { ascending: true }).order('trade_time', { ascending: true, nullsFirst: true }).order('created_at').order('id')
    .range(a, z))
}
export async function createTrade(t: TradeInput): Promise<Trade> {
  return check(await supabase.from('trades').insert(t).select().single())
}
export async function updateTrade(id: string, t: Partial<TradeInput>): Promise<Trade> {
  return check(await supabase.from('trades').update(t).eq('id', id).select().single())
}
export async function deleteTrade(id: string) {
  check(await supabase.from('trades').delete().eq('id', id))
}

// Quand une valeur de liste est renommée, on met à jour les trades qui l'utilisent.
export async function renameOptionInTrades(fieldId: string, from: string, to: string) {
  const rows = await fetchAll<Pick<Trade, 'id' | 'custom'>>((a, z) => supabase.from('trades').select('id, custom').order('id').range(a, z))
  for (const r of rows) {
    const v = r.custom[fieldId]
    let next: CustomValue | undefined
    if (v === from) next = to
    else if (Array.isArray(v) && v.includes(from)) next = v.map(x => (x === from ? to : x))
    if (next !== undefined) check(await supabase.from('trades').update({ custom: { ...r.custom, [fieldId]: next } }).eq('id', r.id))
  }
}
