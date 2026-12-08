import { useMemo, useState } from 'react'
import { groupBy, NONE, type Dimension, type Group } from '../lib/breakdown'
import { FiltersBar, useTradeFilters } from '../lib/filters'
import { nf, pct, rf, tone } from '../lib/format'
import { useSessions } from '../lib/activeSession'
import { computeStats, type RMode, type Stats } from '../lib/stats'
import type { Trade } from '../lib/types'
import { BandChart, BarChart, LineChart } from '../components/charts'
import { OutcomeCounts } from '../components/Outcomes'
import { runMonteCarlo } from '../lib/montecarlo'
import { computeManagement } from '../lib/management'
import { Card } from './Dashboard'
import { Macros } from '../components/Macros'
import { PageHead } from '../components/PageHead'
import { EmptyState } from '../components/EmptyState'
import { DownIcon, UpIcon } from '../components/Icons'

type Tab = 'critere' | 'macros' | 'gestion' | 'simulation' | 'sessions'
type SortKey = 'value' | 'n' | 'wr' | 'net' | 'exp' | 'pf'

const MIN_KEY = 'backtestapp.minTrades.v2'   // v2 : le seuil par défaut passe de 5 à 20
const MIN_DEFAULT = 20
const TAB_KEY = 'backtestapp.analyse.tab'
const DIM_KEY = 'backtestapp.analyse.dim'
const TAB_LABELS: [Tab, string][] = [['critere', 'Par critère'], ['macros', 'Macros (TOI)'], ['gestion', 'R max & BE'], ['simulation', 'Simulation'], ['sessions', 'Comparer les sessions']]
const TABS: Tab[] = TAB_LABELS.map(([t]) => t)
const remember = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* stockage indisponible : la vue ne sera pas retenue */ } }
const recall = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const TOP = 5   // valeurs affichées dans chaque classement

export function AnalysePage() {
  const { f, setF, sessionIds, trades, totalInPeriod, periodTrades, dims, loading, error } = useTradeFilters()
  const [tab, setTabState] = useState<Tab>(() => { const v = recall(TAB_KEY) as Tab | null; return v && TABS.includes(v) ? v : 'critere' })
  const setTab = (t: Tab) => { setTabState(t); remember(TAB_KEY, t) }
  // Flèches : on passe à l'onglet voisin et le focus le suit.
  function onTabKey(e: React.KeyboardEvent) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : step ? (TABS.indexOf(tab) + step + TABS.length) % TABS.length : -1
    if (to < 0) return
    e.preventDefault()
    setTab(TABS[to])
    requestAnimationFrame(() => document.getElementById('tab-' + TABS[to])?.focus())
  }
  const all = useMemo(() => computeStats(trades, f.mode), [trades, f.mode])
  const wait = loading && trades.length === 0
  const [minN, setMinN] = useState(() => Number(recall(MIN_KEY)) || MIN_DEFAULT)
  const changeMin = (v: number) => { setMinN(v); remember(MIN_KEY, String(v)) }

  return (
    <div className="page dash">
      <PageHead title="Analyse" figure={wait ? 'n = …' : `n = ${all.counted}`}
        note={wait ? 'Chargement des trades…' : `trade${all.counted > 1 ? 's' : ''} résolu${all.counted > 1 ? 's' : ''} à découper par critère`} />
      <FiltersBar f={f} setF={setF} sessionIds={sessionIds} dims={dims} trades={trades} totalInPeriod={totalInPeriod} periodTrades={periodTrades} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="tabs-row">
        <div className="tabs" role="tablist" aria-label="Vues de l'analyse" onKeyDown={onTabKey}>
          {TAB_LABELS.map(([t, text]) => (
            <button key={t} id={'tab-' + t} role="tab" type="button" className={tab === t ? 'on' : ''} aria-selected={tab === t} aria-controls="analyse-panel"
              tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}>{text}</button>
          ))}
        </div>
        {tab === 'critere' && (
          <label className="inline small muted">Échantillon minimum
            <input type="number" min={1} value={minN} style={{ width: 64 }}
              onChange={e => changeMin(Math.max(1, Number(e.target.value) || 1))} /> trades
          </label>
        )}
      </div>
      <div className={'dash-body' + (loading ? ' loading' : '')} id="analyse-panel" role="tabpanel" aria-labelledby={'tab-' + tab}>
        {tab === 'critere' && (!loading && all.counted === 0
          ? <EmptyState shown={trades.length} inPeriod={totalInPeriod} total={trades.length} sessions={sessionIds.length} />
          : <>
          <ByCriterion dims={dims} trades={trades} mode={f.mode} minN={minN} onMin={changeMin} />
          <TopFlop dims={dims} trades={trades} mode={f.mode} minN={minN} />
        </>)}
        {tab === 'macros' && <Macros dims={dims} periodTrades={periodTrades} criteria={f.criteria} mode={f.mode} initialView="toi:window" />}
        {tab === 'gestion' && <>
          {f.mode === 'sansbe' && <p className="muted small">Cet onglet compare toujours avec et sans BE : le filtre « Résultats » ne s'y applique pas.</p>}
          <Gestion trades={trades} />
        </>}
        {tab === 'simulation' && <Simulation trades={trades} mode={f.mode} />}
        {tab === 'sessions' && <CompareSessions trades={trades} sessionIds={sessionIds} mode={f.mode} onAll={ids => setF({ ...f, sessionIds: ids })} />}
      </div>
    </div>
  )
}

function ByCriterion({ dims, trades, mode, minN, onMin }: { dims: Dimension[]; trades: Trade[]; mode: RMode; minN: number; onMin: (v: number) => void }) {
  const [key, setKeyState] = useState<string | null>(() => recall(DIM_KEY))
  const setKey = (k: string) => { setKeyState(k); remember(DIM_KEY, k) }
  const [sort, setSort] = useState<{ k: SortKey; desc: boolean }>({ k: 'value', desc: false })
  // Sans choix de ta part : le critère qui a le plus de valeurs assez fournies pour être lues.
  const fallback = useMemo(() => {
    const score = (d: Dimension) => groupBy(trades, d, mode).filter(g => g.value !== NONE && g.stats.counted >= minN).length
    return dims.reduce<{ d: Dimension; n: number } | null>((best, d) => { const n = score(d); return !best || n > best.n ? { d, n } : best }, null)?.d
  }, [dims, trades, mode, minN])
  const dim = dims.find(d => d.key === key) ?? fallback
  const groups = useMemo(() => (dim ? groupBy(trades, dim, mode) : []), [dim, trades, mode])

  const sorted = useMemo(() => {
    if (sort.k === 'value') return sort.desc ? [...groups].reverse() : groups
    const val = (g: Group) => ({ n: g.stats.counted, wr: g.stats.winRate, net: g.stats.netR, exp: g.stats.expectancy, pf: g.stats.profitFactor }[sort.k as Exclude<SortKey, 'value'>] ?? -Infinity)
    return [...groups].sort((a, b) => (sort.desc ? val(b) - val(a) : val(a) - val(b)))
  }, [groups, sort])

  if (!dim) return null
  const biggest = Math.max(0, ...groups.map(g => g.stats.counted))
  const maxAbs = Math.max(0.01, ...groups.filter(g => g.stats.counted >= minN).map(g => Math.abs(g.stats.expectancy ?? 0)))
  const th = (k: SortKey, label: string) => (
    <th className={'sortable' + (sort.k === k ? ' sorted' : '')} aria-sort={sort.k === k ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
      <button type="button" className="th-btn" onClick={() => setSort({ k, desc: sort.k === k ? !sort.desc : k !== 'value' })}>
        {label}{sort.k === k && (sort.desc ? <DownIcon /> : <UpIcon />)}
      </button>
    </th>
  )

  return (
    <>
      <div className="chips dim-chips">
        {dims.map(d => <button key={d.key} className={'chip' + (d.key === dim.key ? ' on' : '')} aria-pressed={d.key === dim.key} onClick={() => { setKey(d.key); setSort({ k: 'value', desc: false }) }}>{d.label}</button>)}
      </div>
      {biggest > 0 && biggest < minN && (
        <p className="warn">
          Aucune valeur de « {dim.label} » n'atteint {minN} trades (la plus fournie en a {biggest}) : tout reste grisé, sans barre.{' '}
          <button type="button" className="link" onClick={() => onMin(biggest)}>Abaisser le minimum à {biggest}</button>
        </p>
      )}
      <div className="card table-wrap">
        <table className="trades breakdown">
          <thead>
            <tr>{th('value', dim.label)}{th('n', 'Trades')}{th('wr', 'Win rate')}{th('net', 'Net R')}{th('exp', 'Expectancy')}{th('pf', 'Profit factor')}<th className="bar-col">Expectancy par trade</th></tr>
          </thead>
          <tbody>
            {sorted.length === 0 && <tr><td colSpan={7} className="muted">Aucun trade dans la sélection.</td></tr>}
            {sorted.map(g => {
              const s = g.stats, small = s.counted < minN
              const e = s.expectancy ?? 0
              const w = (Math.abs(e) / maxAbs) * 50
              return (
                <tr key={g.value} className={small ? 'small-sample' : ''} title={small ? `Moins de ${minN} trades : à interpréter avec prudence` : undefined}>
                  <td className={g.value === NONE ? 'muted' : ''}>{g.value}</td>
                  <td>{s.counted}{s.total > s.counted && <span className="muted"> (+{s.total - s.counted})</span>}</td>
                  <td>{pct(s.winRate)}<span className="small"><span className="muted"> · </span><OutcomeCounts win={s.wins} loss={s.losses} be={s.be} /></span></td>
                  <td className={tone(s.netR)}><b>{rf(s.netR)}</b></td>
                  <td className={tone(s.expectancy)}>{rf(s.expectancy)}{s.expLow !== null && <span className="muted small" title="Intervalle de confiance à 95 %"> · {rf(s.expLow)} à {rf(s.expHigh)}</span>}</td>
                  <td>{nf(s.profitFactor)}</td>
                  <td className="bar-col">
                    <div className="hbar">
                      <span className="mid" />
                      {!small && s.expectancy !== null && <span className={'fill ' + (e >= 0 ? 'pos-bg' : 'neg-bg')} style={e >= 0 ? { left: '50%', width: w + '%' } : { right: '50%', width: w + '%' }} />}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="muted small">
        {dim.multi && 'Choix multiples : un trade compte dans chaque valeur cochée, donc les lignes se recoupent. '}
        {groups.some(g => g.stats.counted < minN) && `Les lignes grisées ont moins de ${minN} trades résolus : trop peu pour tracer leur barre. `}
        Après l'expectancy, l'intervalle de confiance à 95 % : plus il est large, moins le chiffre est fiable.
        {groups.some(g => g.stats.total > g.stats.counted) && ' Le nombre entre parenthèses compte les trades non résolus.'}
      </p>
    </>
  )
}

function TopFlop({ dims, trades, mode, minN }: { dims: Dimension[]; trades: Trade[]; mode: RMode; minN: number }) {
  const rows = useMemo(() => {
    const out: { dim: string; value: string; s: Stats }[] = []
    for (const d of dims) for (const g of groupBy(trades, d, mode)) {
      if (g.value !== NONE && g.stats.counted >= minN && g.stats.expLow !== null) out.push({ dim: d.label, value: g.value, s: g.stats })
    }
    return out
  }, [dims, trades, mode, minN])
  // On classe sur la borne prudente de l'intervalle, pas sur la moyenne : une valeur à 8 trades
  // ne passe plus devant une valeur à 60 trades sur un coup de chance.
  // Concluant : tout l'intervalle est du même côté de zéro. Sinon la moyenne peut n'être que de la chance.
  const best = useMemo(() => rows.filter(r => r.s.expectancy! > 0).sort((a, b) => b.s.expLow! - a.s.expLow!).slice(0, TOP), [rows])
  const worst = useMemo(() => rows.filter(r => r.s.expectancy! < 0).sort((a, b) => a.s.expHigh! - b.s.expHigh!).slice(0, TOP), [rows])
  const base = useMemo(() => computeStats(trades, mode).expectancy, [trades, mode])

  const line = (r: (typeof rows)[number], sure: boolean) => (
    <div key={r.dim + r.value} className="stat-row">
      <span><span className="muted small">{r.dim} · </span>{r.value}</span>
      <span><span className="muted small">{r.s.counted} trades · de {rf(r.s.expLow)} à {rf(r.s.expHigh)} · </span><b className={sure ? tone(r.s.expectancy) : 'muted'}>{rf(r.s.expectancy)}</b></span>
    </div>
  )
  const list = (items: typeof rows, title: string, info: string, conclusive: (r: (typeof rows)[number]) => boolean) => {
    const sure = items.filter(conclusive), open = items.filter(r => !conclusive(r))
    return (
      <Card title={title} info={info}>
        {items.length === 0 && <p className="muted small">{rows.length === 0 ? `Pas assez de trades : il faut au moins ${minN} trades par valeur.` : 'Aucune valeur de ce côté de zéro.'}</p>}
        {sure.map(r => line(r, true))}
        {open.length > 0 && <>
          <h3 className="unsure">Pas encore concluant <span className="muted">· l'intervalle passe par zéro</span></h3>
          {open.map(r => line(r, false))}
        </>}
      </Card>
    )
  }
  return (
    <>
      <div className="blocks two-cols">
        {list(best, 'Ce qui marche le mieux', `Les ${TOP} valeurs gagnantes, tous critères confondus, dont le résultat est le plus solide : classées sur la borne basse de l'intervalle de confiance à 95 % de l'expectancy (R moyen par trade), pas sur la moyenne. Une valeur avec peu de trades a un intervalle large et descend. Seules comptent les valeurs avec au moins ${minN} trades. Expectancy globale de la sélection : ${rf(base)}.`, r => r.s.expLow! > 0)}
        {list(worst, 'Ce qui marche le moins', `Les ${TOP} valeurs perdantes dont le résultat est le plus nettement mauvais : classées sur la borne haute de l'intervalle de confiance à 95 % de l'expectancy. Seules comptent les valeurs avec au moins ${minN} trades. Expectancy globale de la sélection : ${rf(base)}.`, r => r.s.expHigh! < 0)}
      </div>
    </>
  )
}

function CompareSessions({ trades, sessionIds, mode, onAll }: { trades: Trade[]; sessionIds: string[]; mode: RMode; onAll: (ids: string[]) => void }) {
  const { sessions } = useSessions()
  const cols = sessionIds.map(id => ({ s: sessions.find(x => x.id === id), stats: computeStats(trades.filter(t => t.session_id === id), mode) })).filter(c => c.s)
  if (cols.length < 2) {
    const open = sessions.filter(s => !s.archived)
    return (
      <div className="card">
        <p>Sélectionne au moins 2 sessions dans les filtres pour les comparer.</p>
        {open.length > 1 && <button className="primary" onClick={() => onAll(open.map(s => s.id))}>Sélectionner toutes les sessions</button>}
      </div>
    )
  }

  const metrics: { label: string; get: (s: Stats) => number | null; fmt: (v: number | null) => string; better: 'high' | 'low' | null }[] = [
    { label: 'Trades', get: s => s.counted, fmt: v => nf(v), better: null },
    { label: 'Net R', get: s => s.netR, fmt: rf, better: 'high' },
    { label: 'Win rate hors BE', get: s => s.winRate, fmt: pct, better: 'high' },
    { label: 'Expectancy', get: s => s.expectancy, fmt: rf, better: 'high' },
    { label: 'Profit factor', get: s => s.profitFactor, fmt: v => nf(v), better: 'high' },
    { label: 'Gain moyen', get: s => s.avgWin, fmt: rf, better: 'high' },
    { label: 'Perte moyenne', get: s => s.avgLoss, fmt: v => (v === null ? '—' : '-' + nf(v) + ' R'), better: 'low' },
    { label: 'Drawdown max', get: s => s.maxDD, fmt: v => (v ? '-' + nf(v) + ' R' : v === 0 ? '0 R' : '—'), better: 'low' },
    { label: 'Recovery factor', get: s => s.recovery, fmt: v => nf(v), better: 'high' },
    { label: 'Série perdante max', get: s => s.maxLossStreak, fmt: v => nf(v), better: 'low' },
  ]

  const all = cols.flatMap(c => c.stats.points.map(p => p.cum))
  const domain: [number, number] = [Math.min(0, ...all), Math.max(0, ...all)]
  const xMax = Math.max(1, ...cols.map(c => c.stats.points.length))

  return (
    <>
      <Card wide title="Comparaison" info="Le meilleur résultat de chaque ligne est surligné. Les courbes en dessous partagent la même échelle, pour être comparables.">
        <div className="table-wrap">
        <table className="trades compare">
          <thead><tr><th></th>{cols.map(c => <th key={c.s!.id}>{c.s!.name}</th>)}</tr></thead>
          <tbody>
            {metrics.map(m => {
              // Une session sans trade résolu n'a ni chiffre ni « meilleur résultat ».
              const vals = cols.map(c => (c.stats.counted || m.label === 'Trades' ? m.get(c.stats) : null))
              const valid = vals.filter((v): v is number => v !== null && Number.isFinite(v))
              const best = m.better && valid.length > 1 && new Set(valid).size > 1 ? (m.better === 'high' ? Math.max(...valid) : Math.min(...valid)) : null
              return (
                <tr key={m.label}>
                  <td className="muted">{m.label}</td>
                  {vals.map((v, i) => <td key={i} className={v !== null && v === best ? 'best' : ''}>{m.fmt(v)}</td>)}
                </tr>
              )
            })}
          </tbody>
        </table>
        </div>
      </Card>
      <div className="charts">
        {cols.map(c => (
          <Card key={c.s!.id} title={c.s!.name} info="Courbe d'équité de la session, en R cumulé.">
            <LineChart label={`Courbe d'équité de ${c.s!.name}`} area="sign" height={150} empty="Aucun trade résolu" domain={domain} xMaxFixed={xMax} data={c.stats.points.map(p => ({
              x: p.n, y: p.cum, tip: <><b>{rf(p.cum)}</b><span>Trade {p.n}</span></>,
            }))} />
          </Card>
        ))}
      </div>
    </>
  )
}

function Gestion({ trades }: { trades: Trade[] }) {
  const m = useMemo(() => computeManagement(trades), [trades])
  const [simMode, setSimMode] = useState<'fixe' | 'pct'>('fixe')
  const sims = simMode === 'fixe' ? m.sims : m.simsPct
  const best = sims.length ? sims.reduce((a, b) => (b.expectancy > a.expectancy ? b : a)) : null
  const label = (x: number) => (simMode === 'fixe' ? nf(x) + ' R' : Math.round(x * 100) + ' %')
  const known = m.beCount - m.beUnknown > 0   // sans « issue sans BE », le bilan serait un faux zéro
  return (
    <>
      <p className="muted">
        {m.withRMax} trade{m.withRMax > 1 ? 's' : ''} sur {m.resolved} {m.withRMax > 1 ? 'ont' : 'a'} un R max observé renseigné : les analyses ci-dessous ne portent que sur eux.
      </p>
      <div className="charts one">
        <Card title="Et si je sortais ailleurs ?" info="TP fixe : même cible X R pour tous les trades. % de mon R target : chaque trade sort à X % de la cible que tu avais prévue (100 % = ta cible, au-delà = viser plus loin). Un trade est gagnant si son R max atteint la cible, sinon il est compté au SL (-1 R). Chaque barre donne l'expectancy (R moyen par trade) avec cette sortie ; si 75 % fait mieux que 100 %, tu vises souvent trop loin. Seuls les trades avec un R max renseigné comptent." wide>
          <div className="seg">
            <button className={simMode === 'fixe' ? 'on' : ''} aria-pressed={simMode === 'fixe'} onClick={() => setSimMode('fixe')}>TP fixe</button>
            <button className={simMode === 'pct' ? 'on' : ''} aria-pressed={simMode === 'pct'} onClick={() => setSimMode('pct')}>% de mon R target</button>
          </div>
          {sims.length === 0
            ? <p className="muted">Renseigne le R max observé de tes trades pour voir la simulation.</p>
            : <>
                <div className="sim-summary">
                  <span>Meilleure sortie : <b>{label(best!.target)}</b></span>
                  <span>Expectancy simulée : <b className={tone(best!.expectancy)}>{rf(best!.expectancy)}</b>{best!.low !== null && <span className="muted small"> · de {rf(best!.low)} à {rf(best!.high)}</span>}</span>
                  <span>Expectancy réelle (mêmes trades) : <b className={tone(m.actualExpectancy)}>{rf(m.actualExpectancy)}</b></span>
                  <span className="muted small">n = {m.withRMax}</span>
                </div>
                {m.withRMax < 30 && <p className="warn">Seulement {m.withRMax} trade{m.withRMax > 1 ? 's' : ''} avec un R max : la « meilleure » sortie est la plus chanceuse de la liste autant que la plus solide. À reprendre vers 30 trades.</p>}
                <BarChart label="Expectancy simulée selon la sortie, en R" height={200} data={sims.map(x => ({
                  label: simMode === 'fixe' ? nf(x.target) + 'R' : Math.round(x.target * 100) + '%', value: x.expectancy,
                  tip: <><b>{rf(x.expectancy)} / trade</b><span>{simMode === 'fixe' ? `TP à ${nf(x.target)} R` : `Sortie à ${Math.round(x.target * 100)} % du R target`}</span><span>WR {pct(x.winRate)} · {x.wins}W {x.losses}L</span><span>Net {rf(x.netR)}</span></>,
                }))} />
              </>}
        </Card>
      </div>
      <div className="blocks">
        <Card title="Gagnants : ce que tu laisses" info="Sur les trades TP avec un R max. R laissé = R max − R target. Efficacité de sortie = R target ÷ R max (100 % = sortie au plus haut).">
          <Row label="Trades TP" value={String(m.tpCount)} />
          {m.avgRMaxWinners === null
            ? <p className="muted small">Aucun TP avec un R max : rien à mesurer.</p>
            : <>
                <Row label="R max moyen des gagnants" value={rf(m.avgRMaxWinners)} />
                <Row label="R laissé sur la table (moyenne)" value={rf(m.avgLeftOnTable)} />
                <Row label="Efficacité de sortie" value={pct(m.exitEfficiency)} />
              </>}
        </Card>
        <Card title="Perdants : jusqu'où ils sont allés" info="Sur les trades SL avec un R max. Un SL qui est d'abord allé à +1 R ou plus aurait pu être protégé par un BE à 1 R.">
          <Row label="Trades SL" value={String(m.slCount)} />
          {m.avgRMaxLosers === null
            ? <p className="muted small">Aucun SL avec un R max : rien à mesurer.</p>
            : <>
                <Row label="R max moyen avant le SL" value={rf(m.avgRMaxLosers)} />
                <Row label="SL passés par +1 R avant" value={m.losersWithRMax ? `${m.losersReached1R} / ${m.losersWithRMax} (${pct(m.losersReached1R / m.losersWithRMax)})` : '—'} />
              </>}
        </Card>
        <Card title="Bilan de tes BE" info="Compare chaque BE à son « issue sans BE ». Un BE qui serait parti au SL t'a sauvé 1 R ; un BE qui serait allé au TP t'a coûté le R target. Effet net = R avec BE − R sans BE.">
          <Row label="Trades BE" value={String(m.beCount)} />
          <Row label="SL évités" value={known ? `${m.beSavedSL} (+${nf(m.beSavedSL)} R)` : '—'} cls={known ? 'pos' : ''} />
          <Row label="TP manqués" value={known ? `${m.beMissedTP} (-${nf(m.beMissedR)} R)` : '—'} cls={known ? 'neg' : ''} />
          {m.beUnknown > 0 && <Row label="Issue sans BE non renseignée" value={String(m.beUnknown)} />}
          <Row label="Effet net du BE" value={known ? rf(m.beNetEffect) : '—'} cls={known ? tone(m.beNetEffect) : ''} />
        </Card>
      </div>
    </>
  )
}

function Row({ label, value, cls = '' }: { label: string; value: string; cls?: string }) {
  return <div className="stat-row"><span className="muted">{label}</span><b className={cls}>{value}</b></div>
}

function Simulation({ trades, mode }: { trades: Trade[]; mode: RMode }) {
  const rs = useMemo(() => computeStats(trades, mode).points.map(p => p.r), [trades, mode])
  const [n, setN] = useState(100)
  const [risk, setRisk] = useState(1)
  const [seed, setSeed] = useState(0)
  const mc = useMemo(() => runMonteCarlo(rs, n), [rs, n, seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const pc = (r: number) => (risk > 0 ? ` (${(r * risk > 0 ? '+' : '') + nf(r * risk, 1)} %)` : '')
  const step = mc ? Math.max(1, Math.floor(n / 100)) : 1

  return (
    <>
      <div className="row-form">
        <label>Nombre de trades simulés<input type="number" min={10} max={2000} value={n} onChange={e => setN(Math.max(10, Math.min(2000, Number(e.target.value) || 10)))} /></label>
        <label>Risque par trade (% du compte)<input type="number" min={0} step={0.1} value={risk} onChange={e => setRisk(Math.max(0, Number(e.target.value) || 0))} /></label>
        <button onClick={() => setSeed(seed + 1)}>Relancer</button>
      </div>
      {!mc ? <div className="card muted">Il faut au moins 2 trades résolus pour simuler.</div> : <>
        {rs.length < 30 && <div className="warn">Seulement {rs.length} trades de base : la simulation reproduit ton échantillon, elle ne peut pas corriger un échantillon trop petit.</div>}
        <div className="blocks">
          <Card title={`Résultat après ${n} trades`} info={`On tire au hasard des résultats parmi tes ${rs.length} trades pour fabriquer 5 000 séries possibles de ${n} trades : la fourchette de ce qui peut arriver avec la même stratégie. 5 % des simulations finissent en dessous du pessimiste, 5 % au-dessus de l'optimiste ; le médian est le cas du milieu.`}>
            <Row label="Pessimiste (5 %)" value={rf(mc.final.p5) + pc(mc.final.p5)} cls={tone(mc.final.p5)} />
            <Row label="Médian" value={rf(mc.final.p50) + pc(mc.final.p50)} cls={tone(mc.final.p50)} />
            <Row label="Optimiste (95 %)" value={rf(mc.final.p95) + pc(mc.final.p95)} cls={tone(mc.final.p95)} />
            <Row label="Probabilité de finir négatif" value={pct(mc.probLoss)} />
          </Card>
          <Card title="Drawdown à prévoir" info="Plus grosse baisse depuis un sommet pendant la série. 95 % : seule 1 simulation sur 20 fait pire.">
            <Row label="Drawdown max médian" value={'-' + nf(mc.maxDD.p50) + ' R' + (risk ? ` (-${nf(mc.maxDD.p50 * risk, 1)} %)` : '')} cls="neg" />
            <Row label="Drawdown max à 95 %" value={'-' + nf(mc.maxDD.p95) + ' R' + (risk ? ` (-${nf(mc.maxDD.p95 * risk, 1)} %)` : '')} cls="neg" />
            <Row label="Pire simulation" value={'-' + nf(mc.maxDD.worst) + ' R'} cls="neg" />
          </Card>
          <Card title="Séries perdantes à prévoir" info="Plus longue suite de pertes consécutives pendant la série de trades simulée.">
            <Row label="Série perdante max médiane" value={String(mc.maxLossStreak.p50)} />
            <Row label="Série perdante max à 95 %" value={String(mc.maxLossStreak.p95)} />
          </Card>
        </div>
        <Card title="Trajectoires possibles" info="Zone : 90 % des simulations (entre 5 % et 95 %). Ligne : la trajectoire médiane." wide>
          <BandChart label="Simulation Monte-Carlo du R cumulé" step={step} low={mc.band.low} mid={mc.band.mid} high={mc.band.high}
            tip={i => <><b>{rf(mc.band.mid[i])}</b><span>Après {i * step} trades (médiane)</span><span>Entre {rf(mc.band.low[i])} et {rf(mc.band.high[i])}</span></>} />
        </Card>
      </>}
    </>
  )
}
