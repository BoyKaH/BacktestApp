import { useEffect, useSyncExternalStore } from 'react'
import { supabase } from './supabase'
import { listAllFields, rewriteTrades, updateField } from './api'
import { cell, colOf, gridOptions, inGrid, isGrouped, parseGrid, rowOf, type Grid } from './grid'
import type { CustomValue, Field } from './types'

// Listes communes : une seule source pour les valeurs qui reviennent dans plusieurs colonnes.
// - Timeframes : lignes de toutes les grilles « par timeframe ».
// - Les autres : une colonne peut y être reliée ; ses valeurs (ou les colonnes de sa grille) viennent alors de la liste.
// Rangées dans le profil du compte Supabase (métadonnées) : aucune table à créer, mêmes listes sur tous les appareils.
// En plus des listes de base, l'utilisateur peut créer ses propres listes (clé « c_… »).
export type ListKey = string
export type LinkKey = string
export interface ListDef { key: ListKey; label: string; hint: string; defaults: string[]; custom?: boolean }

export const LISTS: ListDef[] = [
  { key: 'timeframes', label: 'Timeframes', hint: 'Lignes de toutes les colonnes par timeframe.',
    defaults: ['Monthly', 'Weekly', 'Daily', 'H4', 'H1', 'M15', 'M5', 'M1'] },
  { key: 'pd', label: 'PD arrays', hint: 'Pour les colonnes reliées : valeurs proposées, ou types (colonnes) de leur grille.',
    defaults: ['FVG', 'iFVG', 'Order Block', 'Breaker', 'BPR', 'Rejection Block', 'NWOG', 'RTH Gap', 'Opening Price'] },
  { key: 'tbl', label: 'Time-based liquidity', hint: 'Pour les colonnes reliées : valeurs proposées.',
    defaults: ['Asian H/L', 'London H/L', 'NY AM H/L', 'NY PM H/L', 'Cycle 90m H/L', 'Cycle 30m H/L', 'Cycle 10m H/L', 'PDH/PDL', 'PWH/PWL', 'PMH/PML'] },
]
const CUSTOM_HINT = 'Pour les colonnes reliées : valeurs proposées, ou types (colonnes) de leur grille.'

export interface Store { lists: Record<ListKey, string[]>; links: Record<string, LinkKey>; custom: { key: string; label: string }[] }

/** Toutes les listes : celles de base puis celles créées par l'utilisateur. */
export const allLists = (s: Store): ListDef[] =>
  [...LISTS, ...s.custom.map(c => ({ key: c.key, label: c.label, hint: CUSTOM_HINT, defaults: [], custom: true }))]
/** Listes auxquelles une colonne peut être reliée (toutes sauf Timeframes). */
export const linkable = (s: Store) => allLists(s).filter(l => l.key !== 'timeframes')
export const listLabel = (s: Store, k: ListKey) => allLists(s).find(l => l.key === k)?.label ?? k

const defaults = (): Store => ({ lists: Object.fromEntries(LISTS.map(l => [l.key, l.defaults])), links: {}, custom: [] })
let current: Store = defaults()
let loaded = false
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
const strings = (x: unknown): x is string[] => Array.isArray(x) && x.every(v => typeof v === 'string')

async function load() {
  const { data } = await supabase.auth.getUser()
  const m = data.user?.user_metadata ?? {}
  const next = defaults()
  for (const l of LISTS) if (strings(m.lists?.[l.key])) next.lists[l.key] = m.lists[l.key]
  if (!strings(m.lists?.timeframes) && strings(m.timeframes)) next.lists.timeframes = m.timeframes // première version
  if (Array.isArray(m.customLists)) next.custom = m.customLists.filter((c: unknown): c is { key: string; label: string } =>
    !!c && typeof (c as { key: unknown }).key === 'string' && typeof (c as { label: unknown }).label === 'string')
  for (const c of next.custom) next.lists[c.key] = strings(m.lists?.[c.key]) ? m.lists[c.key] : []
  if (m.links && typeof m.links === 'object') next.links = m.links
  current = next
  loaded = true
  emit()
}

export function useLists(): Store {
  useEffect(() => { if (!loaded) load().catch(() => {}) }, [])
  return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => current)
}
export const useTimeframes = () => useLists().lists.timeframes

async function store(next: Store) {
  const { error } = await supabase.auth.updateUser({ data: { lists: next.lists, links: next.links, customLists: next.custom } })
  if (error) throw new Error(error.message)
  current = next
  emit()
}

/** Crée une liste commune vide ; renvoie sa clé. */
export async function addList(label: string) {
  const key = 'c_' + Date.now().toString(36)
  await store({ ...current, custom: [...current.custom, { key, label }], lists: { ...current.lists, [key]: [] } })
  return key
}

/** Renomme une liste créée par l'utilisateur. */
export async function renameList(key: ListKey, label: string) {
  await store({ ...current, custom: current.custom.map(c => (c.key === key ? { ...c, label } : c)) })
}

/** Supprime une liste créée par l'utilisateur : les colonnes reliées sont déliées et gardent leurs valeurs. */
export async function deleteList(key: ListKey) {
  const lists = { ...current.lists }
  delete lists[key]
  const links = Object.fromEntries(Object.entries(current.links).filter(([, k]) => k !== key))
  await store({ lists, links, custom: current.custom.filter(c => c.key !== key) })
}

/** Trie selon une liste ; ce qui n'y est pas garde son ordre, à la fin. */
export function sortByList(items: string[], list: string[]) {
  const rank = (r: string) => { const i = list.indexOf(r); return i < 0 ? 1e6 : i }
  return [...items].sort((a, b) => rank(a) - rank(b))
}

const hasOpts = (f: Field) => f.type === 'select' || f.type === 'multiselect'
const isGrid = (f: Field) => hasOpts(f) && isGrouped(f.options)

/** Valeurs d'une colonne reliée, rangées : celles de la liste dans son ordre, puis les autres. */
export function arrange(f: Field, list: string[]): string[] {
  if (isGrid(f)) { const g = parseGrid(f.options); return gridOptions({ ...g, cols: sortByList(g.cols, list) }) }
  return [...list.filter(v => f.options.includes(v)), ...f.options.filter(v => !list.includes(v))]
}

/** Colonnes qui utilisent cette valeur de liste. */
export function usedIn(fields: Field[], s: Store, key: ListKey, v: string) {
  if (key === 'timeframes') return fields.filter(f => isGrid(f) && parseGrid(f.options).rows.includes(v))
  return fields.filter(f => s.links[f.id] === key && (isGrid(f) ? parseGrid(f.options).cols.includes(v) : f.options.includes(v)))
}
export const linkedTo = (fields: Field[], s: Store, key: ListKey) =>
  key === 'timeframes' ? fields.filter(isGrid) : fields.filter(f => s.links[f.id] === key && hasOpts(f))

/** Relie une colonne à une liste (ou la délie) et range ses valeurs dans l'ordre de la liste. */
export async function setLink(f: Field, key: LinkKey | null) {
  const links = { ...current.links }
  if (key) links[f.id] = key; else delete links[f.id]
  await store({ ...current, links })
  if (key) {
    const options = arrange(f, current.lists[key] ?? [])
    if (options.join('\n') !== f.options.join('\n')) await updateField(f.id, { options })
  }
}

/** Après une copie de colonnes d'un carnet à l'autre : les copies restent reliées aux mêmes listes. */
export async function copyLinks(ids: Record<string, string>) {
  if (!loaded) await load()
  const links = { ...current.links }
  let changed = false
  for (const [from, to] of Object.entries(ids)) if (current.links[from]) { links[to] = current.links[from]; changed = true }
  if (changed) await store({ ...current, links })
}

/**
 * Enregistre une liste et répercute sur les colonnes concernées :
 * renommage (colonnes et trades), suppression (la valeur n'est plus proposée, les trades gardent la leur) et ordre.
 */
export async function saveList(key: ListKey, next: string[], renames: Record<string, string> = {}, removed: string[] = []) {
  const s: Store = { ...current, lists: { ...current.lists, [key]: next } }
  await store(s)

  const ren = (v: string) => (Object.prototype.hasOwnProperty.call(renames, v) ? renames[v] : v)
  const touched: Record<string, Record<string, string>> = {}
  for (const f of linkedTo(await listAllFields(), s, key)) {
    let options: string[]
    const map: Record<string, string> = {}
    if (isGrid(f)) {
      const g = parseGrid(f.options)
      const axis = key === 'timeframes' ? 'rows' : 'cols'
      const moved = (o: string) => {
        if (!inGrid(o)) return o
        const r = rowOf(o), c = colOf(o)
        return axis === 'rows' ? cell(ren(r), c) : cell(r, ren(c))
      }
      for (const o of f.options) if (moved(o) !== o) map[o] = moved(o)
      const ng: Grid = {
        rows: g.rows.map(r => (axis === 'rows' ? ren(r) : r)),
        cols: g.cols.map(c => (axis === 'cols' ? ren(c) : c)),
        cells: new Set([...g.cells].map(moved)),
        rest: g.rest,
      }
      const kept = ng[axis].filter(x => !removed.includes(x))
      if (!kept.length) continue // on ne vide jamais une grille entière
      ng[axis] = sortByList(kept, next)
      options = gridOptions(ng)
    } else {
      for (const o of f.options) if (ren(o) !== o) map[o] = ren(o)
      const vals = f.options.map(ren).filter(v => !removed.includes(v))
      options = [...next.filter(v => vals.includes(v)), ...vals.filter(v => !next.includes(v))]
    }
    if (Object.keys(map).length) touched[f.id] = map
    if (options.join('\n') !== f.options.join('\n')) {
      const r = (x: string) => map[x] ?? x
      await updateField(f.id, { options, exclusive: f.exclusive.map(r).filter(x => options.includes(x)) })
    }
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
