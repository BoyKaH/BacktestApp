import { supabase } from './supabase'
import type { Field, Session } from './types'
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
