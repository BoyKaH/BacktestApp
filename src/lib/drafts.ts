import type { CustomValue, Trade } from './types'

// Ce qui est tapé et pas encore enregistré, gardé dans le navigateur :
// un brouillon de nouveau trade par session, et un par trade en cours de modification.
export interface StoredDraft<D> {
  d: D
  at: number
  /** Modification : le trade tel qu'il était. S'il a changé depuis, le brouillon ne vaut plus. */
  base?: string
}

const PREFIX = 'backtest:draft:'
const storageKey = (key: string) => PREFIX + key
export const editKey = (tradeId: string) => `edit:${tradeId}`

export function readDraft<D>(key: string): StoredDraft<D> | null {
  try {
    const raw = localStorage.getItem(storageKey(key))
    return raw ? JSON.parse(raw) as StoredDraft<D> : null
  } catch { return null }
}

export function writeDraft<D>(key: string, value: StoredDraft<D> | null) {
  try {
    if (value) localStorage.setItem(storageKey(key), JSON.stringify(value))
    else localStorage.removeItem(storageKey(key))
  } catch { /* stockage indisponible : le brouillon vit seulement dans la page */ }
}

/** Applique aux brouillons la réécriture faite sur les trades (renommage, conversion) : sans cela, un brouillon
 *  réintroduirait l'ancien nom, et une modification en attente serait jetée parce que son trade a changé. */
export function rewriteDrafts(fn: (custom: Record<string, CustomValue>) => Record<string, CustomValue> | null) {
  try {
    for (const k of Object.keys(localStorage).filter(k => k.startsWith(PREFIX))) {
      const key = k.slice(PREFIX.length)
      const stored = readDraft<{ custom?: Record<string, CustomValue> }>(key)
      if (!stored?.d) continue
      const next = fn(stored.d.custom ?? {})
      let base = stored.base
      if (base) {
        const trade = JSON.parse(base) as Trade
        const custom = fn(trade.custom ?? {})
        if (custom) base = JSON.stringify({ ...trade, custom })
      }
      if (next || base !== stored.base) writeDraft(key, { ...stored, d: next ? { ...stored.d, custom: next } : stored.d, base })
    }
  } catch { /* brouillon illisible : on le laisse tel quel */ }
}

/** Ce trade a-t-il une modification commencée et jamais enregistrée ? */
export const hasEditDraft = (t: Trade) => readDraft(editKey(t.id))?.base === JSON.stringify(t)
