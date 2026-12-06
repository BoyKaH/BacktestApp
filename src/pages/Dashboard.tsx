import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { listTrades } from '../lib/api'
import { useSessions } from '../lib/activeSession'
import { computeStats, SCORE_MIN_TRADES, type RMode } from '../lib/stats'
import type { Trade } from '../lib/types'
import { BarChart, Donut, fmtSigned, Gauge, LineChart } from '../components/charts'

const KEY = 'backtestapp.dashboard'
type Range = 'all' | '30' | '90' | '365' | 'custom'
interface Filters { sessionIds: string[]; range: Range; from: string; to: string; mode: RMode }

const nf = (v: number | null | undefined, d = 2) =>
  v === null || v === undefined ? '—' : v === Infinity ? '∞' : v.toLocaleString('fr-FR', { maximumFractionDigits: d })
const rf = (v: number | null | undefined) => (v === null || v === undefined ? '—' : fmtSigned(v) + ' R')
const pct = (v: number | null) => (v === null ? '—' : Math.round(v * 100) + ' %')
const tone = (v: number | null | undefined) => (v === null || v === undefined || v === 0 ? '' : v > 0 ? 'pos' : 'neg')
const dateFr = (iso: string) => iso.split('-').reverse().join('/')
const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('sv-SE') }

function loadFilters(): Filters | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null }
}

export function DashboardPage() {
  const { sessions, activeId } = useSessions()
  const [f, setF] = useState<Filters>(() => loadFilters() ?? { sessionIds: [], range: 'all', from: '', to: '', mode: 'be' })
  const [trades, setTrades] = useState<Trade[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Par défaut : la session active
  const sessionIds = useMemo(() => {
    const valid = f.sessionIds.filter(id => sessions.some(s => s.id === id))
    return valid.length ? valid : activeId ? [activeId] : []
  }, [f.sessionIds, sessions, activeId])

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(f)) }, [f])
  useEffect(() => {
    setLoading(true)
    listTrades(sessionIds).then(t => { setTrades(t); setError(null) }).catch(e => setError(e.message)).finally(() => setLoading(false))
  }, [sessionIds])

  const filtered = useMemo(() => {
    let from = '', to = ''
    if (f.range === 'custom') { from = f.from; to = f.to }
    else if (f.range !== 'all') from = daysAgo(Number(f.range))
    return trades.filter(t => (!from || t.trade_date >= from) && (!to || t.trade_date <= to))
  }, [trades, f])

  const s = useMemo(() => computeStats(filtered, f.mode), [filtered, f.mode])

  function toggleSession(id: string) {
    const cur = sessionIds
    const next = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]
    setF({ ...f, sessionIds: next.length ? next : cur })
  }

  const shown = sessions.filter(x => !x.archived || sessionIds.includes(x.id))

  return (
    <div className="page dash">
      <div className="filters">
        <div className="filter-group">
          <span className="muted small">Sessions</span>
          <div className="chips">
            {shown.map(x => <button key={x.id} className={'chip' + (sessionIds.includes(x.id) ? ' on' : '')} onClick={() => toggleSession(x.id)}>{x.name}</button>)}
            {shown.length > 1 && <button className="chip ghost-chip" onClick={() => setF({ ...f, sessionIds: shown.map(x => x.id) })}>Toutes</button>}
          </div>
        </div>
        <div className="filter-group">
          <span className="muted small">Période</span>
          <div className="chips">
            {([['all', 'Tout'], ['30', '30 j'], ['90', '90 j'], ['365', '1 an'], ['custom', 'Dates…']] as [Range, string][]).map(([k, l]) =>
              <button key={k} className={'chip' + (f.range === k ? ' on' : '')} onClick={() => setF({ ...f, range: k })}>{l}</button>)}
            {f.range === 'custom' && <>
              <input type="date" value={f.from} onChange={e => setF({ ...f, from: e.target.value })} />
              <input type="date" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} />
            </>}
          </div>
        </div>
        <div className="filter-group">
          <span className="muted small">Résultats</span>
          <div className="chips">
            <button className={'chip' + (f.mode === 'be' ? ' on' : '')} onClick={() => setF({ ...f, mode: 'be' })}>Avec BE</button>
            <button className={'chip' + (f.mode === 'sansbe' ? ' on' : '')} onClick={() => setF({ ...f, mode: 'sansbe' })}>Sans BE</button>
          </div>
        </div>
      </div>
      {error && <p className="error">{error}</p>}

      <div className={'dash-body' + (loading ? ' loading' : '')}>
        <div className="kpis">
          <Kpi title="Net R" info="Somme des R de tous les trades résolus de la sélection.">
            <div className={'kpi-big ' + tone(s.netR)}>{rf(s.netR)}</div>
            <div className="muted small">{s.counted} trade(s){s.total > s.counted && ` · ${s.total - s.counted} non résolu(s)`}</div>
          </Kpi>
          <Kpi title="Win rate" info="Gagnants ÷ (gagnants + perdants). Les BE ne comptent pas.">
            <Gauge value={s.winRate} />
            <div className="kpi-big">{pct(s.winRate)}</div>
            <div className="muted small">{s.wins} W · {s.losses} L · {s.be} BE</div>
          </Kpi>
          <Kpi title="Gain moyen / perte moyenne" info="Gain moyen d'un trade gagnant divisé par la perte moyenne d'un trade perdant.">
            <div className="kpi-big">{nf(s.payoff)}</div>
            <SplitBar a={s.avgWin ?? 0} b={s.avgLoss ?? 0} />
            <div className="muted small">{rf(s.avgWin)} · {s.avgLoss === null ? '—' : '-' + nf(s.avgLoss) + ' R'}</div>
          </Kpi>
          <Kpi title="Profit factor" info="Somme des gains ÷ somme des pertes. Au-dessus de 1, la stratégie gagne.">
            <Donut value={s.sumWin + s.sumLoss > 0 ? s.sumWin / (s.sumWin + s.sumLoss) : null} />
            <div className="kpi-big">{nf(s.profitFactor)}</div>
            <div className="muted small">Drawdown max {nf(s.maxDD)} R</div>
          </Kpi>
          <Kpi title="Série en cours" info="Trades consécutifs sans perte depuis le dernier SL, et jours consécutifs sans journée négative.">
            <div className="kpi-big">{s.currentNoLoss} trade{s.currentNoLoss > 1 ? 's' : ''}</div>
            <div className="muted small">sans perte · {s.currentNoLosingDay} jour{s.currentNoLosingDay > 1 ? 's' : ''} sans journée perdante</div>
          </Kpi>
        </div>

        <ScoreCard s={s} />

        <div className="charts">
          <Card title="Courbe d'équité" info="R cumulé, trade après trade, dans l'ordre chronologique." wide>
            <LineChart area color="var(--series)" empty="Aucun trade résolu" data={s.points.map(p => ({
              x: p.n, y: p.cum,
              tip: <><b>{rf(p.cum)}</b><span>Trade {p.n} · {dateFr(p.trade.trade_date)}</span><span className={tone(p.r)}>{rf(p.r)} ({p.trade.outcome})</span></>,
            }))} />
          </Card>
          <Card title="Drawdown" info="Distance en R entre le R cumulé et son plus haut précédent.">
            <LineChart area color="var(--red)" height={180} empty="Aucun trade résolu" data={s.points.map(p => ({
              x: p.n, y: -p.dd,
              tip: <><b>{p.dd ? '-' + nf(p.dd) + ' R' : '0 R'}</b><span>Trade {p.n} · {dateFr(p.trade.trade_date)}</span></>,
            }))} />
          </Card>
          <Card title="R par mois" info="Somme des R de chaque mois.">
            <BarChart height={180} empty="Aucun trade résolu" data={s.months.map(m => ({
              label: m.label, value: m.r,
              tip: <><b>{rf(m.r)}</b><span>{m.label} · {m.trades} trade(s)</span><span>WR {m.wins + m.losses ? Math.round(m.wins / (m.wins + m.losses) * 100) + ' %' : '—'}</span></>,
            }))} />
          </Card>
        </div>

        <div className="blocks">
          <Card title="Performance" info="Expectancy : R moyen par trade. Sharpe par trade : R moyen ÷ écart-type des R.">
            <Row label="Expectancy" value={rf(s.expectancy)} cls={tone(s.expectancy)} />
            <Row label="Profit factor" value={nf(s.profitFactor)} />
            <Row label="Sharpe par trade" value={nf(s.sharpe)} />
            <Row label="Recovery factor" value={nf(s.recovery)} />
          </Card>
          <Card title="Gagnants vs perdants" info="Séries : trades consécutifs. Un BE coupe la série.">
            <Row label="Gain moyen" value={rf(s.avgWin)} cls="pos" />
            <Row label="Perte moyenne" value={s.avgLoss === null ? '—' : '-' + nf(s.avgLoss) + ' R'} cls="neg" />
            <Row label="Série gagnante max" value={String(s.maxWinStreak)} />
            <Row label="Série perdante max" value={String(s.maxLossStreak)} />
          </Card>
          <Card title="Mois" info="Calculé sur les mois où il y a au moins un trade résolu.">
            <Row label="R moyen par mois" value={rf(s.avgRPerMonth)} cls={tone(s.avgRPerMonth)} />
            <Row label="Trades moyens par mois" value={nf(s.avgTradesPerMonth, 1)} />
            <Row label="Mois perdants" value={`${s.losingMonths} / ${s.months.length}`} />
            <Row label="Mois sous 50 % de WR" value={`${s.monthsUnder50} / ${s.months.length}`} />
          </Card>
        </div>
      </div>
    </div>
  )
}

function Info({ text, open, onToggle }: { text: string; open: boolean; onToggle: () => void }) {
  return <>
    <button className="info-btn" aria-label="Explication" aria-expanded={open} onClick={onToggle}>i</button>
    {open && <div className="info-pop">{text}</div>}
  </>
}

function Kpi({ title, info, children }: { title: string; info: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="card kpi">
      <div className="kpi-head"><span>{title}</span><Info text={info} open={open} onToggle={() => setOpen(!open)} /></div>
      <div className="kpi-body">{children}</div>
    </div>
  )
}

function Card({ title, info, children, wide }: { title: string; info: string; children: ReactNode; wide?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={'card block' + (wide ? ' wide' : '')}>
      <div className="block-head"><h3>{title}</h3><Info text={info} open={open} onToggle={() => setOpen(!open)} /></div>
      {children}
    </div>
  )
}

function Row({ label, value, cls = '' }: { label: string; value: string; cls?: string }) {
  return <div className="stat-row"><span className="muted">{label}</span><b className={cls}>{value}</b></div>
}

function SplitBar({ a, b }: { a: number; b: number }) {
  const t = a + b
  const pa = t ? (a / t) * 100 : 50
  return <div className="split"><span style={{ width: pa + '%', background: 'var(--green)', opacity: t ? 1 : 0.2 }} /><span style={{ width: 100 - pa + '%', background: 'var(--red)', opacity: t ? 1 : 0.2 }} /></div>
}

function ScoreCard({ s }: { s: ReturnType<typeof computeStats> }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="card block score">
      <div className="block-head">
        <h3>Score de performance</h3>
        <Info open={open} onToggle={() => setOpen(!open)}
          text="Moyenne de 6 axes, chacun rempli de 0 à 100 %. Repère de lecture, pas une règle de la formation. Suit la période choisie." />
      </div>
      {s.score ? (
        <div className="score-body">
          <div className="score-value"><span className="kpi-huge">{Math.round(s.score.value * 100)}</span><span className="muted">/ 100</span></div>
          <div className="axes">
            {s.score.axes.map(a => (
              <div key={a.key} className="axis" title={a.help}>
                <div className="axis-head"><span>{a.label}</span><span className="muted small">{a.display}</span></div>
                <div className="axis-bar"><span style={{ width: Math.round(a.value * 100) + '%' }} /></div>
                {open && <div className="muted small">{a.help}</div>}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="muted">Pas assez de trades : {s.counted} / {SCORE_MIN_TRADES}. Le score s'affiche à partir de {SCORE_MIN_TRADES} trades avec un R sur la période.</p>
      )}
    </div>
  )
}
