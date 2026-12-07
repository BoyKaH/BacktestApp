import type { Trade } from './types'

// Ce qui est tapé et pas encore enregistré, gardé dans le navigateur :
// un brouillon de nouveau trade par session, et un par trade en cours de modification.
export interface StoredDraft<D> {
  d: D
  at: number
  /** Modification : le trade tel qu'il était. S'il a changé depuis, le brouillon ne vaut plus. */
  base?: string
}

const storageKey = (key: string) => `backtest:draft:${key}`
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

/** Ce trade a-t-il une modification commencée et jamais enregistrée ? */
export const hasEditDraft = (t: Trade) => readDraft(editKey(t.id))?.base === JSON.stringify(t)
