export const fmtSigned = (v: number) => (v > 0 ? '+' : '') + v.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
export const nf = (v: number | null | undefined, d = 2) =>
  v === null || v === undefined ? '—' : v === Infinity ? '∞' : v.toLocaleString('fr-FR', { maximumFractionDigits: d })
export const rf = (v: number | null | undefined) => (v === null || v === undefined ? '—' : fmtSigned(v) + ' R')
export const pct = (v: number | null) => (v === null ? '—' : Math.round(v * 100) + ' %')
export const tone = (v: number | null | undefined) => (v === null || v === undefined || v === 0 ? '' : v > 0 ? 'pos' : 'neg')
export const dateFr = (iso: string) => iso.split('-').reverse().join('/')
