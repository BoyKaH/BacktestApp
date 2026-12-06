import { rObtenu, rSansBe } from './r'
import type { Trade } from './types'

export type RMode = 'be' | 'sansbe'

export interface Point { trade: Trade; r: number; cum: number; dd: number; n: number }
export interface MonthStat { key: string; label: string; r: number; trades: number; wins: number; losses: number }
export interface ScoreAxis { key: string; label: string; value: number; display: string; help: string }

export interface Stats {
  total: number          // trades dans le filtre
  counted: number        // trades avec un R (résolus)
  wins: number; losses: number; be: number
  netR: number
  winRate: number | null       // hors BE
  avgWin: number | null; avgLoss: number | null; payoff: number | null
  sumWin: number; sumLoss: number
  profitFactor: number | null
  expectancy: number | null
  sharpe: number | null
  sortino: number | null
  sqn: number | null
  wrLow: number | null; wrHigh: number | null   // intervalle de confiance 95 % (Wilson)
  maxDD: number
  recovery: number | null
  maxWinStreak: number; maxLossStreak: number
  currentNoLoss: number; currentNoLosingDay: number
  points: Point[]
  months: MonthStat[]
  avgRPerMonth: number | null; avgTradesPerMonth: number | null
  losingMonths: number; monthsUnder50: number
  score: { value: number; axes: ScoreAxis[] } | null
}

export const SCORE_MIN_TRADES = 10
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

export function sortTrades(trades: Trade[]) {
  return [...trades].sort((a, b) =>
    a.trade_date.localeCompare(b.trade_date) || (a.trade_time ?? '').localeCompare(b.trade_time ?? '') || a.created_at.localeCompare(b.created_at))
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

export function computeStats(trades: Trade[], mode: RMode): Stats {
  const rOf = mode === 'be' ? rObtenu : rSansBe
  const sorted = sortTrades(trades)
  const points: Point[] = []
  let cum = 0, peak = 0, maxDD = 0
  for (const t of sorted) {
    const r = rOf(t)
    if (r === null) continue
    cum += r
    peak = Math.max(peak, cum)
    const dd = peak - cum
    maxDD = Math.max(maxDD, dd)
    points.push({ trade: t, r, cum, dd, n: points.length + 1 })
  }
  const rs = points.map(p => p.r)
  const winsR = rs.filter(r => r > 0), lossR = rs.filter(r => r < 0)
  const sumWin = winsR.reduce((a, b) => a + b, 0)
  const sumLoss = -lossR.reduce((a, b) => a + b, 0)
  const counted = rs.length
  const netR = sumWin - sumLoss
  const mean = counted ? netR / counted : null
  const sd = counted > 1 ? Math.sqrt(rs.reduce((a, r) => a + (r - mean!) ** 2, 0) / (counted - 1)) : null
  const avgWin = winsR.length ? sumWin / winsR.length : null
  const avgLoss = lossR.length ? sumLoss / lossR.length : null

  // Séries
  let maxWinStreak = 0, maxLossStreak = 0, w = 0, l = 0
  for (const r of rs) {
    if (r > 0) { w++; l = 0 } else if (r < 0) { l++; w = 0 } else { w = 0; l = 0 }
    maxWinStreak = Math.max(maxWinStreak, w); maxLossStreak = Math.max(maxLossStreak, l)
  }
  let currentNoLoss = 0
  for (let i = rs.length - 1; i >= 0 && rs[i] >= 0; i--) currentNoLoss++
  const days = new Map<string, number>()
  for (const p of points) days.set(p.trade.trade_date, (days.get(p.trade.trade_date) ?? 0) + p.r)
  const dayVals = [...days.values()]
  let currentNoLosingDay = 0
  for (let i = dayVals.length - 1; i >= 0 && dayVals[i] >= 0; i--) currentNoLosingDay++

  // Mois
  const mm = new Map<string, MonthStat>()
  for (const p of points) {
    const key = p.trade.trade_date.slice(0, 7)
    const m = mm.get(key) ?? { key, label: MOIS[Number(key.slice(5)) - 1] + ' ' + key.slice(2, 4), r: 0, trades: 0, wins: 0, losses: 0 }
    m.r += p.r; m.trades++
    if (p.r > 0) m.wins++
    if (p.r < 0) m.losses++
    mm.set(key, m)
  }
  const months = [...mm.values()].sort((a, b) => a.key.localeCompare(b.key))
  const losingMonths = months.filter(m => m.r < 0).length
  const monthsUnder50 = months.filter(m => m.wins + m.losses > 0 && m.wins / (m.wins + m.losses) < 0.5).length

  const winRate = winsR.length + lossR.length ? winsR.length / (winsR.length + lossR.length) : null
  const profitFactor = sumLoss > 0 ? sumWin / sumLoss : sumWin > 0 ? Infinity : null
  const payoff = avgWin !== null && avgLoss ? avgWin / avgLoss : null
  const recovery = maxDD > 0 ? netR / maxDD : netR > 0 ? Infinity : null

  let score: Stats['score'] = null
  if (counted >= SCORE_MIN_TRADES) {
    const f = (x: number | null) => (x === null ? '—' : x === Infinity ? '∞' : x.toLocaleString('fr-FR', { maximumFractionDigits: 2 }))
    const axes: ScoreAxis[] = [
      { key: 'wr', label: 'Win %', value: clamp01((winRate ?? 0) / 0.7), display: winRate === null ? '—' : Math.round(winRate * 100) + ' %', help: 'Win rate hors BE. Plein à 70 %.' },
      { key: 'pf', label: 'Profit factor', value: clamp01((profitFactor ?? 0) / 2.5), display: f(profitFactor), help: 'Somme des gains ÷ somme des pertes. Plein à 2,5.' },
      { key: 'payoff', label: 'Gain / perte', value: clamp01((payoff ?? (avgWin ? 2.5 : 0)) / 2.5), display: f(payoff), help: 'Gain moyen ÷ perte moyenne. Plein à 2,5.' },
      { key: 'recovery', label: 'Recovery', value: clamp01((recovery ?? 0) / 8), display: f(recovery), help: 'Net R ÷ drawdown max : combien de fois le gain couvre la pire baisse. Plein à 8.' },
      { key: 'dd', label: 'Drawdown max', value: clamp01(1 - maxDD / 40), display: f(maxDD) + ' R', help: 'Plus il est petit, plus l’axe est plein : 0 R = plein, 40 R ou plus = vide.' },
      { key: 'reg', label: 'Régularité', value: months.length ? months.filter(m => m.r > 0).length / months.length : 0, display: months.length ? `${months.filter(m => m.r > 0).length} / ${months.length} mois` : '—', help: 'Part des mois positifs parmi les mois tradés.' },
    ]
    score = { value: axes.reduce((a, x) => a + x.value, 0) / axes.length, axes }
  }

  // Sortino : R moyen ÷ écart à la baisse ; SQN (Van Tharp) : √min(n,100) × R moyen ÷ écart-type
  const downside = counted ? Math.sqrt(rs.reduce((a, r) => a + Math.min(0, r) ** 2, 0) / counted) : 0
  const sortino = counted && downside > 0 ? mean! / downside : null
  const sqn = sd ? (Math.sqrt(Math.min(counted, 100)) * mean!) / sd : null
  const nWL = winsR.length + lossR.length
  let wrLow: number | null = null, wrHigh: number | null = null
  if (nWL > 0) {
    const z = 1.96, p = winsR.length / nWL
    const den = 1 + z * z / nWL, c = p + z * z / (2 * nWL), h = z * Math.sqrt(p * (1 - p) / nWL + z * z / (4 * nWL * nWL))
    wrLow = (c - h) / den; wrHigh = (c + h) / den
  }

  return {
    sortino, sqn, wrLow, wrHigh,
    total: trades.length, counted, wins: winsR.length, losses: lossR.length, be: rs.filter(r => r === 0).length,
    netR, winRate, avgWin, avgLoss, payoff, sumWin, sumLoss, profitFactor,
    expectancy: mean, sharpe: sd ? mean! / sd : null, maxDD, recovery,
    maxWinStreak, maxLossStreak, currentNoLoss, currentNoLosingDay,
    points, months,
    avgRPerMonth: months.length ? netR / months.length : null,
    avgTradesPerMonth: months.length ? counted / months.length : null,
    losingMonths, monthsUnder50, score,
  }
}
