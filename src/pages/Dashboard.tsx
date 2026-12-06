import { useMemo, useState, type ReactNode } from 'react'
import { FiltersBar, useTradeFilters } from '../lib/filters'
import { computeStats, SCORE_MIN_TRADES } from '../lib/stats'
import { BarChart, Donut, Gauge, LineChart } from '../components/charts'
import { dateFr, nf, pct, rf, tone } from '../lib/format'


export function DashboardPage() {
  const { f, setF, sessionIds, trades: filtered, loading, error } = useTradeFilters()
  const s = useMemo(() => computeStats(filtered, f.mode), [filtered, f.mode])

  return (
    <div className="page dash">
      <FiltersBar f={f} setF={setF} sessionIds={sessionIds} />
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

export function Info({ text, open, onToggle }: { text: string; open: boolean; onToggle: () => void }) {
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

export function Card({ title, info, children, wide }: { title: string; info: string; children: ReactNode; wide?: boolean }) {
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
