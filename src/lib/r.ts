import type { Trade } from './types'

// Même logique que le fichier Excel :
// TP → +R target, SL → -1, BE → 0 (si R target > 1), non résolu → pas de R.
// Journal : le résultat est saisi directement, il prime sur tout calcul.
export function rObtenu(t: Pick<Trade, 'outcome' | 'r_target' | 'result_r'>): number | null {
  if (t.result_r != null) return t.result_r
  if (t.r_target == null || !(t.r_target > 0)) return null
  switch (t.outcome) {
    case 'TP': return t.r_target
    case 'SL': return -1
    case 'BE': return t.r_target > 1 ? 0 : null
    default: return null
  }
}

// R si le BE n'avait pas été pris : on regarde l'issue sans BE.
export function rSansBe(t: Pick<Trade, 'outcome' | 'r_target' | 'outcome_no_be' | 'result_r'>): number | null {
  const r = rObtenu(t)
  if (r === null) return null
  if (t.result_r != null) return r
  if (t.outcome !== 'BE') return r
  if (t.outcome_no_be === 'TP') return t.r_target
  if (t.outcome_no_be === 'SL') return -1
  return null
}
