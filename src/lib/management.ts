import { rObtenu } from './r'
import type { Trade } from './types'

// R max observé = plus haut atteint en faveur du trade (en R) avant le SL
// ou la fin d'observation.

export interface TargetSim { target: number; wins: number; losses: number; winRate: number; expectancy: number; netR: number; low: number | null; high: number | null }

/** Intervalle à 95 % de l'expectancy d'une sortie à X R : chaque trade vaut son gain ou -1 R. */
function interval(rs: number[]) {
  const n = rs.length
  if (n < 2) return { low: null, high: null }
  const mean = rs.reduce((a, b) => a + b, 0) / n
  const half = 1.96 * Math.sqrt(rs.reduce((a, r) => a + (r - mean) ** 2, 0) / (n - 1) / n)
  return { low: mean - half, high: mean + half }
}

export interface Management {
  resolved: number
  withRMax: number
  // Gagnants
  tpCount: number
  avgLeftOnTable: number | null     // R max − R target, moyenne sur les TP
  exitEfficiency: number | null     // R obtenu ÷ R max, moyenne sur les TP
  avgRMaxWinners: number | null
  // Perdants
  slCount: number
  avgRMaxLosers: number | null
  losersReached1R: number           // SL qui étaient allés à +1 R ou plus
  losersWithRMax: number
  // Simulation de TP fixe
  sims: TargetSim[]
  simsPct: TargetSim[]               // sortie à X % du R target de chaque trade (target = X)
  actualExpectancy: number | null
  // BE
  beCount: number
  beSavedSL: number                 // BE qui seraient partis au SL
  beMissedTP: number                // BE qui seraient allés au TP
  beMissedR: number                 // R de TP manqués
  beUnknown: number
  beNetEffect: number               // R avec BE − R sans BE
}

export function computeManagement(trades: Trade[]): Management {
  const resolved = trades.filter(t => rObtenu(t) !== null)
  const withRMax = resolved.filter(t => t.r_max !== null && t.r_max >= 0)
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

  const tps = resolved.filter(t => t.outcome === 'TP')
  const tpsMax = tps.filter(t => t.r_max !== null)
  const sls = resolved.filter(t => t.outcome === 'SL')
  const slsMax = sls.filter(t => t.r_max !== null)

  // Simulation : TP fixe à X R. Gagné si R max ≥ X, sinon -1 (SL).
  const maxR = Math.max(0, ...withRMax.map(t => t.r_max!))
  const top = Math.min(10, Math.max(3, Math.ceil(maxR * 2) / 2))
  const sims: TargetSim[] = []
  if (withRMax.length) {
    for (let x = 0.5; x <= top + 1e-9; x += 0.5) {
      const wins = withRMax.filter(t => t.r_max! >= x).length
      const losses = withRMax.length - wins
      const netR = wins * x - losses
      sims.push({ target: x, wins, losses, winRate: wins / withRMax.length, netR, expectancy: netR / withRMax.length, ...interval(withRMax.map(t => (t.r_max! >= x ? x : -1))) })
    }
  }
  // Simulation : sortie à une fraction du R target prévu sur chaque trade.
  const simsPct: TargetSim[] = []
  if (withRMax.length) {
    for (const f of [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2]) {
      let wins = 0, netR = 0
      for (const t of withRMax) {
        const x = f * t.r_target!
        if (t.r_max! >= x) { wins++; netR += x } else netR -= 1
      }
      simsPct.push({ target: f, wins, losses: withRMax.length - wins, winRate: wins / withRMax.length, netR, expectancy: netR / withRMax.length, ...interval(withRMax.map(t => (t.r_max! >= f * t.r_target! ? f * t.r_target! : -1))) })
    }
  }
  const actualR = withRMax.map(t => rObtenu(t)!)

  const bes = resolved.filter(t => t.outcome === 'BE')
  const beSavedSL = bes.filter(t => t.outcome_no_be === 'SL').length
  const beMissed = bes.filter(t => t.outcome_no_be === 'TP')
  const beMissedR = beMissed.reduce((a, t) => a + t.r_target!, 0)

  return {
    resolved: resolved.length,
    withRMax: withRMax.length,
    tpCount: tps.length,
    avgLeftOnTable: avg(tpsMax.map(t => Math.max(0, t.r_max! - t.r_target!))),
    exitEfficiency: avg(tpsMax.filter(t => t.r_max! > 0).map(t => Math.min(1, t.r_target! / t.r_max!))),
    avgRMaxWinners: avg(tpsMax.map(t => t.r_max!)),
    slCount: sls.length,
    avgRMaxLosers: avg(slsMax.map(t => t.r_max!)),
    losersReached1R: slsMax.filter(t => t.r_max! >= 1).length,
    losersWithRMax: slsMax.length,
    sims,
    simsPct,
    actualExpectancy: avg(actualR),
    beCount: bes.length,
    beSavedSL,
    beMissedTP: beMissed.length,
    beMissedR,
    beUnknown: bes.length - beSavedSL - beMissed.length,
    beNetEffect: beSavedSL - beMissedR,
  }
}
