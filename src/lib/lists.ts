import { useEffect, useSyncExternalStore } from 'react'
import { supabase } from './supabase'
import { listAllFields, rewriteTrades, updateField } from './api'
import { cell, colOf, gridOptions, splitTag, withTag, inGrid, isGrouped, NOT_A_TYPE, parseGrid, rowOf, TAG_SEP, type Grid } from './grid'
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
  { key: 'pd', label: 'PD arrays', hint: 'Pour les colonnes reliées : valeurs proposées, ou colonnes de leur grille. Une valeur ajoutée ici y est proposée d’office.',
    defaults: ['FVG', 'iFVG', 'Order Block', 'Breaker', 'BPR', 'Rejection Block', 'NWOG', 'RTH Gap', 'Opening Price'] },
  { key: 'tbl', label: 'Time-based liquidity', hint: 'Pour les colonnes reliées : valeurs proposées. Une valeur ajoutée ici y est proposée d’office.',
    defaults: ['Asian H/L', 'London H/L', 'NY AM H/L', 'NY PM H/L', 'Cycle 90m H/L', 'Cycle 30m H/L', 'Cycle 10m H/L', 'PDH/PDL', 'PWH/PWL', 'PMH/PML'] },
]
const CUSTOM_HINT = 'Pour les colonnes reliées : valeurs proposées, ou colonnes de leur grille. Une valeur ajoutée ici y est proposée d’office.'

export interface Store { lists: Record<ListKey, string[]>; links: Record<string, LinkKey>; custom: { key: string; label: string }[]; tags: Record<string, ListKey> }

/** Précisions proposées sur les valeurs d'une colonne (ex. Bullish / Bearish), ou [] si elle n'en a pas.
 *  La liste qui donne déjà les valeurs ne peut pas en même temps les préciser. */
export const tagsOf = (s: Store, fieldId: string): string[] => { const k = s.tags[fieldId]; return k && s.links[fieldId] !== k ? s.lists[k] ?? [] : [] }

/** Toutes les listes : celles de base puis celles créées par l'utilisateur. */
export const allLists = (s: Store): ListDef[] =>
  [...LISTS, ...s.custom.map(c => ({ key: c.key, label: c.label, hint: CUSTOM_HINT, defaults: [], custom: true }))]
/** Listes auxquelles une colonne peut être reliée (toutes sauf Timeframes). */
export const linkable = (s: Store) => allLists(s).filter(l => l.key !== 'timeframes')
export const listLabel = (s: Store, k: ListKey) => allLists(s).find(l => l.key === k)?.label ?? k

const defaults = (): Store => ({ lists: Object.fromEntries(LISTS.map(l => [l.key, l.defaults])), links: {}, custom: [], tags: {} })
export type ListsStatus = 'loading' | 'ready' | 'error'
let current: Store = defaults()
let status: ListsStatus = 'loading'
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const strings = (x: unknown): x is string[] => Array.isArray(x) && x.every(v => typeof v === 'string')

// Lectures et écritures à la suite : une relecture partie avant une écriture ne la recouvre pas.
let chain: Promise<unknown> = Promise.resolve()
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const p = chain.then(fn, fn)
  chain = p.catch(() => {})
  return p
}

/** Les listes telles qu'elles sont sur le compte. Échoue plutôt que de rendre les listes par défaut. */
async function read(): Promise<Store> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) throw new Error(error?.message ?? 'Failed to fetch')
  const m = data.user.user_metadata ?? {}
  const next = defaults()
  for (const l of LISTS) if (strings(m.lists?.[l.key])) next.lists[l.key] = m.lists[l.key]
  if (!strings(m.lists?.timeframes) && strings(m.timeframes)) next.lists.timeframes = m.timeframes // première version
  if (Array.isArray(m.customLists)) next.custom = m.customLists.filter((c: unknown): c is { key: string; label: string } =>
    !!c && typeof (c as { key: unknown }).key === 'string' && typeof (c as { label: unknown }).label === 'string')
  for (const c of next.custom) next.lists[c.key] = strings(m.lists?.[c.key]) ? m.lists[c.key] : []
  if (m.links && typeof m.links === 'object') next.links = m.links
  if (m.tags && typeof m.tags === 'object') next.tags = Object.fromEntries(Object.entries(m.tags).filter(([, k]) => typeof k === 'string' && k in next.lists)) as Record<string, ListKey>
  return next
}

// Plusieurs demandes au même moment (une par champ affiché) partagent la même relecture.
let reloading: Promise<void> | null = null
export function reloadLists() {
  if (reloading) return reloading
  if (status === 'error') { status = 'loading'; emit() }
  reloading = serial(async () => {
    try { current = await read(); status = 'ready' }
    catch { if (status !== 'ready') status = 'error' }
    reloading = null
    emit()
  })
  return reloading
}

// Revenir sur la page (après un changement fait sur un autre appareil) relit les listes.
if (typeof window !== 'undefined') window.addEventListener('focus', () => { if (status === 'ready') void reloadLists() })

export function useLists(): Store {
  useEffect(() => { if (status !== 'ready') void reloadLists() }, [])
  return useSyncExternalStore(subscribe, () => current)
}
export const useListsStatus = () => useSyncExternalStore(subscribe, () => status)
export const useTimeframes = () => useLists().lists.timeframes

async function write(next: Store) {
  const { error } = await supabase.auth.updateUser({ data: { lists: next.lists, links: next.links, customLists: next.custom, tags: next.tags } })
  if (error) throw new Error(error.message)
  current = next
  status = 'ready'
  emit()
}

/** Tout changement part des listes relues à l'instant : rien d'écrit ailleurs n'est écrasé. */
function mutate(change: (s: Store) => Store) {
  return serial(async () => {
    const next = change(await read())
    await write(next)
    return next
  })
}

/** Crée une liste commune vide ; renvoie sa clé. */
export async function addList(label: string) {
  const key = 'c_' + Date.now().toString(36)
  await mutate(s => ({ ...s, custom: [...s.custom, { key, label }], lists: { ...s.lists, [key]: [] } }))
  return key
}

/** Renomme une liste créée par l'utilisateur. */
export async function renameList(key: ListKey, label: string) {
  await mutate(s => ({ ...s, custom: s.custom.map(c => (c.key === key ? { ...c, label } : c)) }))
}

/** Supprime une liste créée par l'utilisateur : les colonnes reliées sont déliées et gardent leurs valeurs. */
export async function deleteList(key: ListKey) {
  const without = (o: Record<string, ListKey>) => Object.fromEntries(Object.entries(o).filter(([, k]) => k !== key))
  await mutate(s => {
    const lists = { ...s.lists }
    delete lists[key]
    return { lists, links: without(s.links), tags: without(s.tags), custom: s.custom.filter(c => c.key !== key) }
  })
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

/** Les valeurs d'une colonne, complétées par celles qu'elle ne propose pas encore.
 *  Dans une grille, elles arrivent en colonnes cochées à chaque ligne (« NWOG », « Aucune »… restent hors grille). */
function offer(f: Field, values: string[]): string[] {
  if (!isGrid(f)) return [...f.options, ...values.filter(v => !f.options.includes(v))]
  const g = parseGrid(f.options)
  const fresh = values.filter(v => !inGrid(v) && !g.cols.includes(v) && !g.rest.includes(v))
  const cols = fresh.filter(v => !NOT_A_TYPE.test(v))
  for (const c of cols) for (const r of g.rows) g.cells.add(cell(r, c))
  return gridOptions({ ...g, cols: [...g.cols, ...cols], rest: [...g.rest, ...fresh.filter(v => NOT_A_TYPE.test(v))] })
}

/** Colonnes qui utilisent cette valeur de liste. */
export function usedIn(fields: Field[], s: Store, key: ListKey, v: string) {
  if (key === 'timeframes') return fields.filter(f => isGrid(f) && parseGrid(f.options).rows.includes(v))
  return fields.filter(f => s.links[f.id] === key && (isGrid(f) ? parseGrid(f.options).cols.includes(v) : f.options.includes(v)))
}
export const linkedTo = (fields: Field[], s: Store, key: ListKey) =>
  key === 'timeframes' ? fields.filter(isGrid) : fields.filter(f => s.links[f.id] === key && hasOpts(f))

/** Relie une colonne à une liste (ou la délie) : toutes les valeurs de la liste y sont alors proposées, dans son ordre. */
export async function setLink(f: Field, key: LinkKey | null) {
  const next = await mutate(s => {
    const links = { ...s.links }
    if (key) links[f.id] = key; else delete links[f.id]
    return { ...s, links }
  })
  if (key && hasOpts(f)) {
    const list = next.lists[key] ?? []
    const options = arrange({ ...f, options: offer(f, list) }, list)
    if (options.join('\n') !== f.options.join('\n')) await updateField(f.id, { options })
  }
}

/** Choisit la liste qui précise chaque valeur de la colonne (ex. Bullish / Bearish), ou l'enlève. */
export async function setTag(f: Field, key: ListKey | null) {
  await mutate(s => {
    const tags = { ...s.tags }
    if (key) tags[f.id] = key; else delete tags[f.id]
    return { ...s, tags }
  })
}

/** Après une copie de colonnes d'un carnet à l'autre : les copies restent reliées aux mêmes listes. */
export async function copyLinks(ids: Record<string, string>) {
  await mutate(s => {
    const links = { ...s.links }, tags = { ...s.tags }
    for (const [from, to] of Object.entries(ids)) {
      if (s.links[from]) links[to] = s.links[from]
      if (s.tags[from]) tags[to] = s.tags[from]
    }
    return { ...s, links, tags }
  })
}

/**
 * Enregistre une liste et répercute sur les colonnes concernées :
 * renommage (colonnes et trades), suppression (la valeur n'est plus proposée, les trades gardent la leur) et ordre.
 *
 * Ordre d'écriture : les trades, puis les colonnes, puis la liste. Si la connexion coupe en route,
 * la liste porte encore l'ancien nom et refaire la même demande termine le travail.
 */
export async function saveList(key: ListKey, next: string[], renames: Record<string, string> = {}, removed: string[] = [], before: string[] = next) {
  const prev = await serial(read)
  // Ce qui a été ajouté ou retiré ailleurs depuis l'affichage de la liste est respecté.
  const fresh = prev.lists[key] ?? []
  const merged = [
    ...next.filter(v => !(before.includes(v) && !fresh.includes(v))),
    ...fresh.filter(v => !before.includes(v) && !next.includes(v) && !(v in renames)),
  ]
  const s: Store = { ...prev, lists: { ...prev.lists, [key]: merged } }

  // Valeurs nouvelles : proposées d'office dans les colonnes reliées. Les timeframes, eux, se choisissent grille par grille.
  const added = key === 'timeframes' ? [] : merged.filter(v => !fresh.includes(v) && !Object.values(renames).includes(v))
  const ren = (v: string) => (Object.prototype.hasOwnProperty.call(renames, v) ? renames[v] : v)
  const touched: Record<string, Record<string, string>> = {}
  const columns: { id: string; options: string[]; exclusive: string[] }[] = []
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
        rows: [...new Set(g.rows.map(r => (axis === 'rows' ? ren(r) : r)))],
        cols: [...new Set(g.cols.map(c => (axis === 'cols' ? ren(c) : c)))],
        cells: new Set([...g.cells].map(moved)),
        rest: g.rest,
      }
      const kept = ng[axis].filter(x => !removed.includes(x))
      if (!kept.length) continue // on ne vide jamais une grille entière
      ng[axis] = sortByList(kept, merged)
      options = gridOptions(ng)
    } else {
      for (const o of f.options) if (ren(o) !== o) map[o] = ren(o)
      const vals = [...new Set(f.options.map(ren))].filter(v => !removed.includes(v))
      options = [...merged.filter(v => vals.includes(v)), ...vals.filter(v => !merged.includes(v))]
    }
    if (added.length) options = arrange({ ...f, options: offer({ ...f, options }, added) }, merged)
    if (Object.keys(map).length) touched[f.id] = map
    if (options.join('\n') !== f.options.join('\n')) {
      const r = (x: string) => map[x] ?? x
      columns.push({ id: f.id, options, exclusive: f.exclusive.map(r).filter(x => options.includes(x)) })
    }
  }

  // Colonnes que cette liste précise : on renomme la précision dans les trades.
  for (const [fid, k] of Object.entries(s.tags)) if (k === key && Object.keys(renames).length) touched[fid] = touched[fid] ?? {}

  if (Object.keys(touched).length) {
    const r = (fid: string, x: string) => {
      if (touched[fid]?.[x] !== undefined) return touched[fid][x]
      const known = [...tagsOf(prev, fid), ...Object.keys(renames)]
      let [base, tag] = splitTag(x, known)
      if (!tag) {
        // Précision retirée depuis : elle suit quand même le renommage de sa valeur.
        const i = x.lastIndexOf(TAG_SEP)
        if (i < 0 || touched[fid]?.[x.slice(0, i)] === undefined) return x
        base = x.slice(0, i)
        tag = x.slice(i + TAG_SEP.length)
      }
      return withTag(touched[fid]?.[base] ?? base, s.tags[fid] === key ? ren(tag) : tag)
    }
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
  for (const c of columns) await updateField(c.id, { options: c.options, exclusive: c.exclusive })
  await mutate(now => ({ ...now, lists: { ...now.lists, [key]: merged } }))
}
