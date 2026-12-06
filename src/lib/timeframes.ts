import { useEffect, useSyncExternalStore } from 'react'
import { supabase } from './supabase'
import { listFields, rewriteTrades, updateField } from './api'
import { cell, colOf, gridOptions, inGrid, isGrouped, parseGrid, rowOf } from './grid'
import type { CustomValue, Field } from './types'

// Liste des timeframes, commune à toutes les colonnes « par timeframe ».
// Rangée dans le profil du compte Supabase (métadonnées) : aucune table à créer,
// et la même liste sur tous les appareils.
export const DEFAULT_TIMEFRAMES = ['Monthly', 'Weekly', 'Daily', 'H4', 'H1', 'M15', 'M5', 'M1']

let current: string[] = DEFAULT_TIMEFRAMES
let loaded = false
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())

async function load() {
  const { data } = await supabase.auth.getUser()
  const tf = data.user?.user_metadata?.timeframes
  if (Array.isArray(tf) && tf.every(x => typeof x === 'string')) current = tf
  loaded = true
  emit()
}

export function useTimeframes(): string[] {
  useEffect(() => { if (!loaded) load().catch(() => {}) }, [])
  return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => current)
}

/** Trie des timeframes selon la liste commune ; ceux qui n'y sont pas vont à la fin. */
export function sortByList(rows: string[], list: string[]) {
  const rank = (r: string) => { const i = list.indexOf(r); return i < 0 ? 1e6 : i }
  return [...rows].sort((a, b) => rank(a) - rank(b))
}

const gridFields = (fields: Field[]) => fields.filter(f => (f.type === 'select' || f.type === 'multiselect') && isGrouped(f.options))

/** Colonnes en grille qui utilisent ce timeframe. */
export function usedIn(fields: Field[], tf: string) {
  return gridFields(fields).filter(f => parseGrid(f.options).rows.includes(tf))
}

/**
 * Enregistre la liste et répercute sur toutes les grilles : renommage (colonnes et trades),
 * suppression (la ligne quitte les grilles, les trades gardent leur valeur) et ordre des lignes.
 */
export async function saveTimeframes(next: string[], renames: Record<string, string> = {}, removed: string[] = []) {
  const { error } = await supabase.auth.updateUser({ data: { timeframes: next } })
  if (error) throw new Error(error.message)
  current = next
  emit()

  const ren = (o: string) => (inGrid(o) && renames[rowOf(o)] ? cell(renames[rowOf(o)], colOf(o)) : o)
  const touched: Record<string, Record<string, string>> = {}
  for (const f of gridFields(await listFields())) {
    const g = parseGrid(f.options.map(ren))
    const rows = sortByList(g.rows.filter(r => !removed.includes(r)), next)
    if (!rows.length) continue // on ne vide jamais une grille entière
    const options = gridOptions({ ...g, rows })
    const map: Record<string, string> = {}
    for (const o of f.options) if (ren(o) !== o) map[o] = ren(o)
    if (Object.keys(map).length) touched[f.id] = map
    if (options.join('\n') !== f.options.join('\n'))
      await updateField(f.id, { options, exclusive: f.exclusive.map(ren).filter(x => options.includes(x)) })
  }

  if (!Object.keys(touched).length) return
  const r = (fid: string, x: string) => touched[fid]?.[x] ?? x
  await rewriteTrades(custom => {
    let changed = false
    const out: Record<string, CustomValue> = { ...custom }
    for (const fid of Object.keys(touched)) {
      const v = custom[fid]
      if (typeof v === 'string' && r(fid, v) !== v) { out[fid] = r(fid, v); changed = true }
      else if (Array.isArray(v) && v.some(x => r(fid, x) !== x)) { out[fid] = [...new Set(v.map(x => r(fid, x)))]; changed = true }
    }
    return changed ? out : null
  })
}
