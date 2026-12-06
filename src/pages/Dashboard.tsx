import { useMemo, useState, type ReactNode } from 'react'
import { FiltersBar, useTradeFilters } from '../lib/filters'
import { computeStats, SCORE_MIN_TRADES, type Stats } from '../lib/stats'
import { BarChart, CalendarHeatmap, LineChart } from '../components/charts'
import { OutcomeBar, OutcomeCounts } from '../components/Outcomes'
import { InfoIcon } from '../components/Icons'
import { PageHead } from '../components/PageHead'
import { dateFr, nf, pct, rf, tone } from '../lib/format'


export function DashboardPage() {
  const { f, setF, sessionIds, trades: filtered, totalInPeriod, periodTrades, dims, loading, error } = useTradeFilters()
  const s = useMemo(() => computeStats(filtered, f.mode), [filtered, f.mode])
  // Pendant le chargement, on n'affiche pas des zéros calculés sur une liste vide.
  const wait = loading && filtered.length === 0

  return (
    <div className="page dash">
      <PageHead title="Dashboard" figure={wait ? 'n = …' : `n = ${s.counted}`}
        note={wait ? 'Chargement des trades…' : <>trade{s.counted > 1 ? 's' : ''} résolu{s.counted > 1 ? 's' : ''} dans la sélection · {sessionIds.length} session{sessionIds.length > 1 ? 's' : ''}{s.total > s.counted && ` · ${s.total - s.counted} non résolu${s.total - s.counted > 1 ? 's' : ''}`}</>} />
      <FiltersBar f={f} setF={setF} sessionIds={sessionIds} dims={dims} trades={filtered} totalInPeriod={totalInPeriod} periodTrades={periodTrades} />
      {error && <p className="error" role="alert">{error}</p>}
      {!loading && s.counted > 0 && s.counted < 30 && (
        <div className="warn">
          Échantillon de {s.counted} trade{s.counted > 1 ? 's' : ''} : les stats sont encore peu fiables.
          {s.wrLow !== null && <> Avec ce nombre de trades, ton vrai win rate se situe probablement entre {pct(s.wrLow)} et {pct(s.wrHigh)}.</>}
          {' '}Vise au moins 30 trades, idéalement 100, avant de tirer des conclusions.
        </div>
      )}

      <div className={'dash-body' + (loading ? ' loading' : '')}>
        <dl className="kpis" aria-busy={loading}>
          <Kpi title="Net R" info="Somme des R de tous les trades résolus de la sélection.">
            <span className={'kpi-big ' + (wait ? '' : tone(s.netR))}>{wait ? '…' : rf(s.netR)}</span>
            {!wait && <span className="kpi-note">n = {s.counted}{s.total > s.counted && ` · ${s.total - s.counted} non résolu${s.total - s.counted > 1 ? 's' : ''}`}</span>}
          </Kpi>
          <Kpi title="Win rate hors BE" info="Gagnants ÷ (gagnants + perdants). Les BE ne comptent pas. Entre crochets, l'IC 95 % : fourchette où se situe probablement ton vrai win rate, vu le nombre de trades.">
            <span className="kpi-big">{wait ? '…' : pct(s.winRate)}</span>
            {!wait && <span className="kpi-note">n = {s.wins + s.losses}{s.wrLow !== null && s.wrHigh !== null && ` · [${Math.round(s.wrLow * 100)}–${Math.round(s.wrHigh * 100)} %]`}</span>}
            {!wait && <><OutcomeBar win={s.wins} loss={s.losses} be={s.be} /><span className="kpi-note"><OutcomeCounts win={s.wins} loss={s.losses} be={s.be} /></span></>}
          </Kpi>
          <Kpi title="Gain moyen / perte moyenne" info="Gain moyen d'un trade gagnant divisé par la perte moyenne d'un trade perdant.">
            <span className="kpi-big">{wait ? '…' : nf(s.payoff)}</span>
            {!wait && <span className="kpi-note">{rf(s.avgWin)} · {s.avgLoss === null ? '—' : '-' + nf(s.avgLoss) + ' R'}</span>}
          </Kpi>
          <Kpi title="Profit factor" info="Somme des gains ÷ somme des pertes. Au-dessus de 1, la stratégie gagne.">
            <span className={'kpi-big ' + (wait || s.profitFactor === null ? '' : tone(s.profitFactor - 1))}>{wait ? '…' : nf(s.profitFactor)}</span>
            {!wait && <span className="kpi-note">Drawdown max {nf(s.maxDD)} R</span>}
          </Kpi>
          <Kpi title="Série en cours" info="Trades consécutifs sans perte depuis le dernier SL, et jours consécutifs sans journée négative.">
            <span className="kpi-big">{wait ? '…' : `${s.currentNoLoss} trade${s.currentNoLoss > 1 ? 's' : ''}`}</span>
            {!wait && <span className="kpi-note">sans perte · {s.currentNoLosingDay} jour{s.currentNoLosingDay > 1 ? 's' : ''} sans journée perdante</span>}
          </Kpi>
        </dl>

        {!wait && <ScoreCard s={s} />}

        <div className="charts">
          <Card title="Courbe d'équité" info="R cumulé, trade après trade, dans l'ordre chronologique." wide>
            <LineChart area="sign" empty="Aucun trade résolu" data={s.points.map(p => ({
              x: p.n, y: p.cum,
              tip: <><b>{rf(p.cum)}</b><span>Trade {p.n} · {dateFr(p.trade.trade_date)}</span><span className={tone(p.r)}>{rf(p.r)} ({p.trade.outcome})</span></>,
            }))} />
          </Card>
          <Card title="Drawdown" info="Distance en R entre le R cumulé et son plus haut précédent.">
            <LineChart area color="var(--neg)" height={180} empty="Aucun trade résolu" data={s.points.map(p => ({
              x: p.n, y: -p.dd,
              tip: <><b>{p.dd ? '-' + nf(p.dd) + ' R' : '0 R'}</b><span>Trade {p.n} · {dateFr(p.trade.trade_date)}</span></>,
            }))} />
          </Card>
          <Card title="R par mois" info="Somme des R de chaque mois.">
            <BarChart height={180} empty="Aucun trade résolu" data={s.months.map(m => ({
              label: m.label, value: m.r,
              tip: <><b>{rf(m.r)}</b><span>{m.label} · {m.trades} trade{m.trades > 1 ? 's' : ''}</span><span>WR {m.wins + m.losses ? Math.round(m.wins / (m.wins + m.losses) * 100) + ' %' : '—'}</span></>,
            }))} />
          </Card>
        </div>

        <div className="charts">
          <Card title="Distribution des R" info="Nombre de trades par résultat en R (arrondi à 0,5 R).">
            <BarChart height={180} empty="Aucun trade résolu" data={histogram(s)} />
          </Card>
          <Card title="Calendrier" info="Une case par jour tradé : vert si la journée est positive, rouge si elle est négative. Plus la couleur est forte, plus le R du jour est grand. Survole une case pour le détail.">
            <CalendarHeatmap days={dailyR(s)} />
          </Card>
        </div>

        <div className="blocks">
          <Card title="Performance" info="Expectancy : R moyen par trade. Sharpe : R moyen ÷ écart-type des R. Sortino : comme le Sharpe mais ne pénalise que les pertes. SQN (Van Tharp) : √(trades, max 100) × R moyen ÷ écart-type ; au-dessus de 2,5 c’est bon, au-dessus de 3 excellent.">
            <Row label="Expectancy" value={rf(s.expectancy)} cls={tone(s.expectancy)} />
            <Row label="Profit factor" value={nf(s.profitFactor)} />
            <Row label="Sharpe par trade" value={nf(s.sharpe)} />
            <Row label="Recovery factor" value={nf(s.recovery)} />
            <Row label="Sortino par trade" value={nf(s.sortino)} />
            <Row label="SQN" value={s.sqn === null ? '—' : `${nf(s.sqn)} · ${sqnLabel(s.sqn)}`} />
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
    <button className="info-btn" aria-label="Explication" aria-expanded={open} onClick={onToggle}><InfoIcon /></button>
    {open && <div className="info-pop">{text}</div>}
  </>
}

function Kpi({ title, info, children }: { title: string; info: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="kpi">
      <dt className="kpi-head"><span>{title}</span><Info text={info} open={open} onToggle={() => setOpen(!open)} /></dt>
      <dd className="kpi-body">{children}</dd>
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

function sqnLabel(v: number) {
  if (v < 1.6) return 'faible'
  if (v < 2) return 'sous la moyenne'
  if (v < 2.5) return 'moyen'
  if (v < 3) return 'bon'
  if (v < 5) return 'excellent'
  return 'exceptionnel'
}

function histogram(s: Stats) {
  const counts = new Map<number, number>()
  for (const p of s.points) { const b = Math.round(p.r * 2) / 2; counts.set(b, (counts.get(b) ?? 0) + 1) }
  return [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([b, n]) => ({
    label: (b > 0 ? '+' : '') + nf(b) + 'R', value: n,
    color: b > 0 ? 'var(--pos)' : b < 0 ? 'var(--neg)' : 'var(--faint)',
    tip: <><b>{n} trade{n > 1 ? 's' : ''}</b><span>Résultat {(b > 0 ? '+' : '') + nf(b)} R</span><span>{pct(n / s.counted)} des trades</span></>,
  }))
}

function dailyR(s: Stats) {
  const m = new Map<string, { r: number; n: number }>()
  for (const p of s.points) { const d = m.get(p.trade.trade_date) ?? { r: 0, n: 0 }; d.r += p.r; d.n++; m.set(p.trade.trade_date, d) }
  return m
}
