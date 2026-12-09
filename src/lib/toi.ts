import { useEffect, useSyncExternalStore } from 'react'
import { supabase } from './supabase'
import type { Trade } from './types'

// Fenêtres de temps (TOI, « macros ») : des créneaux de la journée où l'on veut comparer ses trades
// à ceux pris en dehors. Chaque fenêtre est donnée dans le fuseau des fenêtres (New York par défaut) ;
// l'heure d'entrée d'un trade peut être saisie dans un autre fuseau (New York par défaut, comme le graphique). La conversion passe
// par la date du trade, donc les semaines où l'heure d'été ne change pas au même moment (mars, fin octobre)
// restent justes.
// Rangées dans le profil du compte Supabase (comme les listes communes) : mêmes réglages sur tous les appareils.

export interface ToiWindow { id: string; session: string; start: string; end: string; fav: boolean; on: boolean }
export interface ToiConfig { inputTz: string; windowTz: string; windows: ToiWindow[] }

export const TZ_CHOICES: [string, string][] = [
  ['Europe/Paris', 'Paris'], ['America/New_York', 'New York'], ['Europe/London', 'Londres'], ['UTC', 'UTC'],
]
export const tzLabel = (tz: string) => TZ_CHOICES.find(([k]) => k === tz)?.[1] ?? tz

const w = (session: string, fav: boolean, ...slots: [string, string][]): ToiWindow[] =>
  slots.map(([start, end]) => ({ id: `${session}-${start}`.replace(/\W+/g, '').toLowerCase(), session, start, end, fav, on: true }))

/** Les sessions préférées de la formation, en heure de New York. */
export const DEFAULT_WINDOWS: ToiWindow[] = [
  ...w('Asian', false, ['18:45', '19:15'], ['19:45', '20:15'], ['20:45', '21:15'], ['21:45', '22:15']),
  ...w('London', true, ['02:45', '03:15'], ['03:45', '04:15']),
  ...w('London', false, ['04:45', '05:15'], ['05:45', '06:15']),
  ...w('NY AM', false, ['07:45', '08:15'], ['08:45', '09:15']),
  ...w('NY AM', true, ['09:45', '10:15'], ['10:45', '11:15']),
  ...w('NY PM', false, ['11:45', '12:15'], ['12:45', '13:15']),
  ...w('NY PM', true, ['13:45', '14:15'], ['14:45', '15:15']),
]
export const defaultToi = (): ToiConfig => ({ inputTz: 'America/New_York', windowTz: 'America/New_York', windows: DEFAULT_WINDOWS.map(x => ({ ...x })) })

// ---------- Heures et fuseaux ----------

const HM = /^([01]\d|2[0-3]):[0-5]\d$/
export const validHm = (s: string) => HM.test(s)
const minutes = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5))

const fmtCache = new Map<string, Intl.DateTimeFormat>()
function parts(ms: number, tz: string) {
  let f = fmtCache.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    fmtCache.set(tz, f)
  }
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map(x => [x.type, x.value]))
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute }
}
/** Décalage du fuseau par rapport à UTC, en ms, à cet instant. */
function offset(ms: number, tz: string) {
  const p = parts(ms, tz)
  return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi) - Math.floor(ms / 60000) * 60000
}
/** Instant UTC d'une heure murale (date + heure) dans un fuseau. */
export function wallToUtc(date: string, hm: string, tz: string) {
  const guess = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), +hm.slice(0, 2), +hm.slice(3, 5))
  const o1 = offset(guess - offset(guess, tz), tz)
  return guess - o1
}
/** Minutes depuis minuit, dans le fuseau `tz`, de l'heure d'entrée du trade. Null sans heure. */
export function minuteIn(t: Pick<Trade, 'trade_date' | 'trade_time'>, inputTz: string, tz: string): number | null {
  if (!t.trade_time || !t.trade_date) return null
  const hm = t.trade_time.slice(0, 5)
  if (inputTz === tz) return minutes(hm)
  const p = parts(wallToUtc(t.trade_date, hm, inputTz), tz)
  return p.h * 60 + p.mi
}
/** Fenêtre [début, fin[ ; une fenêtre qui passe minuit (ex. 23:45-00:15) est gérée. */
export function inWindow(m: number, win: Pick<ToiWindow, 'start' | 'end'>) {
  const a = minutes(win.start), b = minutes(win.end)
  return a <= b ? m >= a && m < b : m >= a || m < b
}
/** La même heure dans un autre fuseau, pour une date donnée (affichage). */
export function convertHm(hm: string, from: string, to: string, date = new Date().toLocaleDateString('sv-SE')) {
  if (from === to || !validHm(hm)) return hm
  const p = parts(wallToUtc(date, hm, from), to)
  return String(p.h).padStart(2, '0') + ':' + String(p.mi).padStart(2, '0')
}

export const windowName = (x: ToiWindow) => `${x.session}${x.fav ? ' ★' : ''} ${x.start}-${x.end}`
export const sessionName = (x: ToiWindow) => x.session + (x.fav ? ' ★' : '')

export const IN = 'Dans une macro'
export const OUT = 'Hors macro'
export const FAV = 'Macro favorite ★'
export const OTHER = 'Autre macro'

/** Les fenêtres actives qui contiennent l'heure d'entrée du trade ; null si le trade n'a pas d'heure. */
export function windowsOf(t: Trade, c: ToiConfig): ToiWindow[] | null {
  const m = minuteIn(t, c.inputTz, c.windowTz)
  if (m === null) return null
  return c.windows.filter(x => x.on && validHm(x.start) && validHm(x.end) && inWindow(m, x))
}

// ---------- Réglages sur le compte ----------

let current: ToiConfig = defaultToi()
let loaded = false
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())

function parse(raw: unknown): ToiConfig {
  const d = defaultToi()
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Partial<ToiConfig>
  const okTz = (tz: unknown): tz is string => { try { return typeof tz === 'string' && !!new Intl.DateTimeFormat('en', { timeZone: tz }) } catch { return false } }
  const windows = Array.isArray(r.windows)
    ? r.windows.filter((x): x is ToiWindow => !!x && typeof x.session === 'string' && typeof x.start === 'string' && typeof x.end === 'string')
        .map((x, i) => ({ id: typeof x.id === 'string' ? x.id : 'w' + i, session: x.session, start: x.start, end: x.end, fav: !!x.fav, on: x.on !== false }))
    : d.windows
  return { inputTz: okTz(r.inputTz) ? r.inputTz : d.inputTz, windowTz: okTz(r.windowTz) ? r.windowTz : d.windowTz, windows }
}

async function reload() {
  const { data } = await supabase.auth.getUser()
  if (data.user) { current = parse(data.user.user_metadata?.toi); loaded = true; emit() }
}

export async function saveToi(next: ToiConfig) {
  const { error } = await supabase.auth.updateUser({ data: { toi: next } })
  if (error) throw new Error(error.message)
  current = next
  emit()
}

export function useToi(): ToiConfig {
  useEffect(() => { if (!loaded) void reload().catch(() => { /* hors ligne : réglages par défaut */ }) }, [])
  return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => current)
}
