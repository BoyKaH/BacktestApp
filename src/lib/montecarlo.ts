// Simulation Monte-Carlo : on retire au hasard (avec remise) des R parmi tes trades
// pour fabriquer des milliers de séries possibles de N trades.

export interface MonteCarlo {
  runs: number; nTrades: number
  final: { p5: number; p50: number; p95: number }
  probLoss: number
  maxDD: { p50: number; p95: number; worst: number }
  maxLossStreak: { p50: number; p95: number }
  band: { low: number[]; mid: number[]; high: number[] }
}

const q = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))]

export function runMonteCarlo(rs: number[], nTrades: number, runs = 5000): MonteCarlo | null {
  if (rs.length < 2 || nTrades < 1) return null
  const finals: number[] = [], dds: number[] = [], streaks: number[] = []
  const paths: Float64Array[] = Array.from({ length: nTrades + 1 }, () => new Float64Array(runs))
  for (let k = 0; k < runs; k++) {
    let cum = 0, peak = 0, dd = 0, streak = 0, maxStreak = 0
    for (let i = 1; i <= nTrades; i++) {
      const r = rs[(Math.random() * rs.length) | 0]
      cum += r
      if (cum > peak) peak = cum
      if (peak - cum > dd) dd = peak - cum
      streak = r < 0 ? streak + 1 : 0
      if (streak > maxStreak) maxStreak = streak
      paths[i][k] = cum
    }
    finals.push(cum); dds.push(dd); streaks.push(maxStreak)
  }
  const sf = [...finals].sort((a, b) => a - b), sd = [...dds].sort((a, b) => a - b), ss = [...streaks].sort((a, b) => a - b)
  const step = Math.max(1, Math.floor(nTrades / 100))
  const low: number[] = [], mid: number[] = [], high: number[] = []
  for (let i = 0; i <= nTrades; i += step) {
    const col = Array.from(paths[i]).sort((a, b) => a - b)
    low.push(q(col, 0.05)); mid.push(q(col, 0.5)); high.push(q(col, 0.95))
  }
  return {
    runs, nTrades,
    final: { p5: q(sf, 0.05), p50: q(sf, 0.5), p95: q(sf, 0.95) },
    probLoss: finals.filter(f => f < 0).length / runs,
    maxDD: { p50: q(sd, 0.5), p95: q(sd, 0.95), worst: sd[sd.length - 1] },
    maxLossStreak: { p50: q(ss, 0.5), p95: q(ss, 0.95) },
    band: { low, mid, high },
  }
}
