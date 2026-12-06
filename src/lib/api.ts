import { supabase } from './supabase'
import type { CustomValue, Field, Session, Trade } from './types'
import { ICT_TEMPLATE } from './template'

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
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
export async function countTradesBySession(): Promise<Record<string, number>> {
  const rows = check(await supabase.from('trades').select('session_id')) as { session_id: string }[]
  const counts: Record<string, number> = {}
  for (const r of rows) counts[r.session_id] = (counts[r.session_id] ?? 0) + 1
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
  return check(await supabase.from('trades').select('*').in('session_id', sessionIds)
    .order('trade_date', { ascending: true }).order('trade_time', { ascending: true, nullsFirst: true }).order('created_at'))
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
  const rows = check(await supabase.from('trades').select('id, custom')) as Pick<Trade, 'id' | 'custom'>[]
  for (const r of rows) {
    const v = r.custom[fieldId]
    let next: CustomValue | undefined
    if (v === from) next = to
    else if (Array.isArray(v) && v.includes(from)) next = v.map(x => (x === from ? to : x))
    if (next !== undefined) check(await supabase.from('trades').update({ custom: { ...r.custom, [fieldId]: next } }).eq('id', r.id))
  }
}
