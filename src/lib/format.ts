// Un arrondi qui tombe à zéro s'écrit « 0 », jamais « -0 ».
export const fmtSigned = (v: number) => { const r = Math.round(v * 100) / 100 || 0; return (r > 0 ? '+' : '') + r.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) }
export const nf = (v: number | null | undefined, d = 2) =>
  v === null || v === undefined ? '—' : v === Infinity ? '∞' : v.toLocaleString('fr-FR', { maximumFractionDigits: d })
export const rf = (v: number | null | undefined) => (v === null || v === undefined ? '—' : fmtSigned(v) + ' R')
export const pct = (v: number | null) => (v === null ? '—' : Math.round(v * 100) + ' %')
export const tone = (v: number | null | undefined) => (v === null || v === undefined || v === 0 ? '' : v > 0 ? 'pos' : 'neg')
// « 1 trade », « 3 trades » : jamais de « trade(s) ».
export const nTrades = (n: number) => `${n} trade${n > 1 ? 's' : ''}`
export const dateFr = (iso: string) => iso.split('-').reverse().join('/')
