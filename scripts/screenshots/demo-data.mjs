import { readFileSync } from 'node:fs'
// Fausses données de démonstration pour les captures du README, reproductibles (graine fixe).
// Rien ici ne vient d'un vrai compte.
let seed = 42
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
const pick = a => a[Math.floor(rnd() * a.length)]
const some = (a, k) => [...a].sort(() => rnd() - .5).slice(0, k)
const uuid = (p, i) => `00000000-0000-4000-8000-${p}${String(i).padStart(11, '0')}`.slice(0, 36)

// Modèle ICT, lu depuis le code de l'app
const src = readFileSync(new URL('../../src/lib/template.ts', import.meta.url), 'utf8')
const ICT = JSON.parse(src.slice(src.indexOf('= [') + 2).trim())

export const fields = []
ICT.forEach((f, i) => fields.push({ id: uuid('b', i), label: f.label, type: f.type, options: f.options, exclusive: f.exclusive, required: i < 3, position: i, active: true, mode: 'backtest', created_at: '2026-01-05T10:00:00Z' }))
const J = [
  { label: 'Dans le plan', type: 'checkbox', options: [], exclusive: [] },
  { label: 'Setup', type: 'select', options: ['Continuation FVG', 'Reversal SMT', 'Breaker retest', 'Opening range'], exclusive: [] },
  { label: 'Biais HTF', type: 'select', options: ['Bull', 'Bear', 'Neutre'], exclusive: [] },
  { label: 'État d’esprit', type: 'select', options: ['Calme', 'Pressé', 'FOMO', 'Revanche'], exclusive: [] },
  { label: 'Erreurs', type: 'multiselect', options: ['Entrée anticipée', 'SL déplacé', 'Sortie trop tôt', 'Taille trop grosse', 'Aucune'], exclusive: ['Aucune'] },
]
J.forEach((f, i) => fields.push({ id: uuid('c', i), ...f, required: i === 0, position: i, active: true, mode: 'journal', created_at: '2026-09-01T10:00:00Z' }))
const F = Object.fromEntries(fields.map(f => [f.mode + ':' + f.label, f]))

export const sessions = [
  { id: uuid('a', 1), name: 'NQ 2024 · NY AM', description: 'Kill zone 9h30-11h, toutes confluences', archived: true, mode: 'backtest', created_at: '2026-01-05T10:00:00Z' },
  { id: uuid('a', 2), name: 'NQ 2025 · S1', description: 'Premier semestre 2025, entrées M5/M1', archived: false, mode: 'backtest', created_at: '2026-03-10T10:00:00Z' },
  { id: uuid('a', 3), name: 'NQ 2025 · S2 avec SMT', description: 'Uniquement les setups avec SMT', archived: false, mode: 'backtest', created_at: '2026-06-02T10:00:00Z' },
  { id: uuid('a', 4), name: 'Live · Octobre', description: 'Compte éval 50k', archived: false, mode: 'journal', created_at: '2026-10-01T08:00:00Z' },
  { id: uuid('a', 5), name: 'Live · Novembre', description: 'Compte éval 50k', archived: false, mode: 'journal', created_at: '2026-11-01T08:00:00Z' },
  { id: uuid('a', 6), name: 'Live · Décembre', description: 'Compte financé', archived: false, mode: 'journal', created_at: '2026-12-01T08:00:00Z' },
]

function weekdays(from, to) {
  const out = []
  for (let d = new Date(from); d <= new Date(to); d.setUTCDate(d.getUTCDate() + 1)) { const w = d.getUTCDay(); if (w && w < 6) out.push(d.toISOString().slice(0, 10)) }
  return out
}
const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00`
const tv = () => 'https://www.tradingview.com/x/' + Array.from({ length: 8 }, () => pick('abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789')).join('') + '/'
const contractOf = d => { const [y, m] = d.split('-').map(Number); const q = ['H', 'M', 'U', 'Z'][Math.floor((m - 1) / 3)]; return `MNQ${q}${y}` }

export const trades = []
let n = 0
function backtest(sessionId, from, to, count, smtOnly) {
  const days = some(weekdays(from, to), count).sort()
  for (const day of days) {
    const fv = l => F['backtest:' + l]
    const bias = pick(['Bull', 'Bull', 'Bear', 'Bear', 'Neutre'])
    const disp = rnd() < .65, c369 = rnd() < .3
    const smt = smtOnly || rnd() < .5 ? some(['SMT sessions', 'SMT 90 minutes', 'SMT H/L low tf'], 1 + Math.floor(rnd() * 2)) : ['Aucune']
    const env = pick(['LRLR', 'LRLR', 'HRLR'])
    const tf = pick(['M5', 'M5', 'M1', 'M3', 'M15'])
    let p = .31 + (disp ? .12 : -.06) + (smt[0] !== 'Aucune' ? .07 : 0) + (env === 'LRLR' ? .05 : -.06) + (bias === 'Neutre' ? -.1 : 0)
    const rt = pick([1.5, 2, 2, 2.5, 3, 3, 4])
    p -= (rt - 2.5) * .05
    const u = rnd()
    let outcome, noBe = null, rmax
    if (u < .11) { outcome = 'BE'; noBe = rnd() < .45 ? 'TP' : 'SL'; rmax = +(1 + rnd() * (rt - 1)).toFixed(1) }
    else if (u < .11 + p) { outcome = 'TP'; rmax = +(rt + rnd() * 2.5).toFixed(1) }
    else if (u < .97) { outcome = 'SL'; rmax = +(rnd() * 1.6).toFixed(1) }
    else { outcome = 'Non résolu'; rmax = +(rnd() * 1.5).toFixed(1) }
    const t = 570 + Math.floor(rnd() * 100)
    trades.push({
      id: uuid('d', ++n), session_id: sessionId, trade_date: day, trade_time: hhmm(t), direction: bias === 'Bear' ? 'Short' : bias === 'Bull' ? 'Long' : pick(['Long', 'Short']),
      tv_links: tv(), r_target: rt, result_r: null, outcome, outcome_no_be: noBe, r_max: rmax, end_time: outcome === 'Non résolu' ? hhmm(t + 90) : null,
      comment: rnd() < .2 ? pick(['Belle réaction sur le FVG H1', 'Entrée un peu tôt', 'News à 10h', 'Range serré avant l’entrée', 'Parfait, à refaire']) : null,
      contract: contractOf(day),
      custom: {
        [fv('Biais HTF').id]: bias, [fv('Timeframe du biais').id]: pick(['Daily', 'Daily', 'H4', 'Weekly']),
        [fv('Reversal ou Continuation').id]: pick(['Reversal', 'Continuation', 'Continuation']),
        [fv('Type du POI principal').id]: pick(['FVG', 'FVG', 'Order Block', 'Breaker', 'iFVG', 'BPR']),
        [fv('Timeframe du POI principal').id]: pick(['H4', 'H1', 'H1', 'M15', 'Daily']),
        [fv('POI imbriqués / confluences').id]: some(['H4 — FVG', 'H1 — FVG', 'H1 — Order Block', 'M15 — FVG', 'Daily — iFVG', 'NWOG'], 1 + Math.floor(rnd() * 2)),
        [fv('TBL liquidée / manipulée avant entry').id]: some(['London H/L', 'Asian H/L', 'PDH/PDL', 'Cycle 90m H/L'], 1 + Math.floor(rnd() * 2)),
        [fv('SMT').id]: smt, [fv('SMT adverse').id]: rnd() < .15 ? ['SMT 90 minutes'] : ['Aucune'],
        [fv('Éléments du CSD').id]: some(['MSS', 'iFVG', 'FVG du nouvel orderflow', 'Breaker'], 1 + Math.floor(rnd() * 2)),
        [fv("Déclencheur / zone d'exécution").id]: pick(['Retour dans FVG', 'Retour dans FVG', 'Retour dans iFVG', 'Retour dans Order Block', 'Market / Early']),
        [fv('Displacement').id]: disp, [fv('Liquidity Environment').id]: env, [fv("Timeframe d'entrée").id]: tf,
        [fv('Placement du SL initial').id]: pick(['Derrière le swing du setup / CSD', 'Derrière le PD Array d’entrée']),
        [fv('Confluence 369').id]: c369,
      },
      created_at: `${day}T20:${String(n % 60).padStart(2, '0')}:00Z`,
    })
  }
}
backtest(sessions[0].id, '2024-01-02', '2024-12-20', 72)
backtest(sessions[1].id, '2025-01-02', '2025-06-30', 58)
backtest(sessions[2].id, '2025-07-01', '2025-12-19', 41, true)

function journal(sessionId, from, to) {
  const days = weekdays(from, to).flatMap(d => Array(Math.floor(rnd() * 4.4)).fill(d))
  for (const [i, day] of days.entries()) {
    const fj = l => F['journal:' + l]
    const inPlan = rnd() < .66
    const mind = inPlan ? pick(['Calme', 'Calme', 'Calme', 'Pressé']) : pick(['Pressé', 'FOMO', 'Revanche', 'Calme'])
    const errs = inPlan ? (rnd() < .8 ? ['Aucune'] : ['Sortie trop tôt']) : some(['Entrée anticipée', 'SL déplacé', 'Taille trop grosse', 'Sortie trop tôt'], 1 + Math.floor(rnd() * 2))
    const p = inPlan ? .52 : .3
    const u = rnd()
    const r = u < .08 ? 0 : u < .08 + p ? +(inPlan ? 1.2 + rnd() * 2.3 : .4 + rnd() * 1.6).toFixed(2) : -(inPlan ? .85 + rnd() * .15 : .9 + rnd() * .8).toFixed(2)
    const bias = pick(['Bull', 'Bear', 'Neutre'])
    const t = 570 + (i > 0 && days[i - 1] === day ? 75 : 0) + Math.floor(rnd() * 70)
    trades.push({
      id: uuid('e', ++n), session_id: sessionId, trade_date: day, trade_time: hhmm(t), direction: bias === 'Bear' ? 'Short' : 'Long',
      tv_links: tv(), r_target: null, result_r: r, outcome: r > 0 ? 'TP' : r < 0 ? 'SL' : 'BE', outcome_no_be: null, r_max: null, end_time: null,
      comment: !inPlan && rnd() < .5 ? pick(['Pris sans confirmation', 'Je voulais me refaire', 'Trop tôt avant la news']) : null,
      contract: null,
      custom: { [fj('Dans le plan').id]: inPlan, [fj('Setup').id]: pick(J[1].options), [fj('Biais HTF').id]: bias, [fj('État d’esprit').id]: mind, [fj('Erreurs').id]: errs },
      created_at: `${day}T21:${String(n % 60).padStart(2, '0')}:00Z`,
    })
  }
}
journal(sessions[3].id, '2026-10-01', '2026-10-30')
journal(sessions[4].id, '2026-11-02', '2026-11-30')
journal(sessions[5].id, '2026-12-01', '2026-12-07')
