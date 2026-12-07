import { useSyncExternalStore } from 'react'

// Deux carnets dans la même application : le backtest et le journal de trading.
// Chacun a ses sessions et ses colonnes (donc ses trades) ; les listes communes
// (Timeframes, PD arrays…) restent partagées. Le choix est retenu dans le navigateur.
export type Mode = 'backtest' | 'journal'
export const MODE_LABEL: Record<Mode, string> = { backtest: 'Backtest', journal: 'Journal' }

const KEY = 'backtestapp.mode'
function read(): Mode {
  // Sans choix enregistré, un téléphone ouvre le journal : le backtest se fait sur ordinateur.
  const first: Mode = typeof window !== 'undefined' && window.matchMedia('(max-width: 720px)').matches ? 'journal' : 'backtest'
  try {
    const saved = localStorage.getItem(KEY)
    return saved === 'journal' || saved === 'backtest' ? saved : first
  } catch { return first }
}

let current: Mode = read()

// Le carnet se voit partout : la coque change de teinte (CSS) et l'onglet du navigateur le nomme.
function mark(m: Mode) {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.notebook = m
  document.title = `TradingBook · ${MODE_LABEL[m]}`
}
mark(current)
const subs = new Set<() => void>()
const listeners = new Set<(m: Mode) => void>()

export const getMode = () => current
export function setMode(m: Mode) {
  if (m === current) return
  current = m
  mark(m)
  try { localStorage.setItem(KEY, m) } catch { /* stockage indisponible : le choix vaut pour cette visite */ }
  listeners.forEach(f => f(m))
  subs.forEach(f => f())
}
/** Appelé avant que l'écran ne change de carnet (ex. : vider la mémoire des lectures). */
export function onModeChange(f: (m: Mode) => void) { listeners.add(f); return () => { listeners.delete(f) } }

export const useMode = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, getMode)

/** Clé de stockage propre au carnet : celle du backtest reste inchangée. */
export const modeKey = (key: string) => (current === 'backtest' ? key : `${key}.${current}`)

/** Le mot pour une ligne saisie : observation en backtest, trade dans le journal. */
export const noun = (m: Mode = current) => (m === 'journal' ? 'trade' : 'observation')
