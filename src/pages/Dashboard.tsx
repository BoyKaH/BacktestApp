import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { FiltersBar, useTradeFilters } from '../lib/filters'
import { computeStats, type Stats } from '../lib/stats'
import { BarChart, CalendarHeatmap, LineChart } from '../components/charts'
import { OutcomeBar, OutcomeCounts } from '../components/Outcomes'
import { InfoIcon } from '../components/Icons'
import { PageHead } from '../components/PageHead'
import { EmptyState } from '../components/EmptyState'
import { dateFr, nf, pct, rf, tone } from '../lib/format'
import { Compare } from '../components/Compare'
import { Macros } from '../components/Macros'
import { useMode } from '../lib/mode'


export function DashboardPage() {
  const { f, setF, sessionIds, trades: filtered, totalInPeriod, periodTrades, dims, loading, error } = useTradeFilters()
  const s = useMemo(() => computeStats(filtered, f.mode), [filtered, f.mode])
  const journal = useMode() === 'journal'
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

      {!loading && s.counted === 0 ? <EmptyState shown={filtered.length} inPeriod={totalInPeriod} total={filtered.length} sessions={sessionIds.length} /> :
      <div className={'dash-body' + (loading ? ' loading' : '')}>
        <dl className="kpis" aria-busy={loading}>
          <Kpi title="Net R" info="Somme des R de tous les trades résolus de la sélection.">
            <span className={'kpi-big ' + (wait ? '' : tone(s.netR))}>{wait ? '…' : rf(s.netR)}</span>
            {!wait && <span className="kpi-note">n = {s.counted}{s.total > s.counted && ` · ${s.total - s.counted} non résolu${s.total - s.counted > 1 ? 's' : ''}`}</span>}
          </Kpi>
          <Kpi title="Expectancy" info="R moyen par trade résolu : ce que rapporte un trade en moyenne.">
            <span className={'kpi-big ' + (wait ? '' : tone(s.expectancy))}>{wait ? '…' : rf(s.expectancy)}</span>
            {!wait && <span className="kpi-note">par trade · n = {s.counted}{s.expLow !== null && ` · [${rf(s.expLow)} à ${rf(s.expHigh)}]`}</span>}
          </Kpi>
          <Kpi title="Win rate hors BE" info="Gagnants ÷ (gagnants + perdants). Les BE ne comptent pas. Entre crochets, l'IC 95 % : fourchette où se situe probablement ton vrai win rate, vu le nombre de trades.">
            <span className="kpi-big">{wait ? '…' : pct(s.winRate)}</span>
            {!wait && <span className="kpi-note">n = {s.wins + s.losses}{s.wrLow !== null && s.wrHigh !== null && ` · [${Math.round(s.wrLow * 100)}–${Math.round(s.wrHigh * 100)} %]`}</span>}
            {!wait && <><OutcomeBar win={s.wins} loss={s.losses} be={s.be} /><span className="kpi-note"><OutcomeCounts win={s.wins} loss={s.losses} be={s.be} /></span></>}
          </Kpi>
          <Kpi title="Profit factor" info="Somme des gains ÷ somme des pertes. Au-dessus de 1, la stratégie gagne.">
            <span className={'kpi-big ' + (wait || s.profitFactor === null ? '' : tone(s.profitFactor - 1))}>{wait ? '…' : nf(s.profitFactor)}</span>
            {!wait && <span className="kpi-note">n = {s.counted}</span>}
          </Kpi>
          <Kpi title="Drawdown max" info="La plus grosse baisse du R cumulé depuis un plus haut, sur la sélection.">
            <span className={'kpi-big ' + (wait || !s.maxDD ? '' : 'neg')}>{wait ? '…' : s.maxDD ? '-' + nf(s.maxDD) + ' R' : '0 R'}</span>
            {!wait && <span className="kpi-note">n = {s.counted}</span>}
          </Kpi>
        </dl>

        {journal && <Compare dims={dims} periodTrades={periodTrades} criteria={f.criteria} mode={f.mode} />}
        <Macros dims={dims} periodTrades={periodTrades} criteria={f.criteria} mode={f.mode} />

        <div className="charts">
          <Card title="Courbe d'équité" info="R cumulé, trade après trade, dans l'ordre chronologique." wide>
            <LineChart label="Courbe d'équité" area="sign" empty="Aucun trade résolu" data={s.points.map(p => ({
              x: p.n, y: p.cum,
              tip: <><b>{rf(p.cum)}</b><span>Trade {p.n} · {dateFr(p.trade.trade_date)}</span><span className={tone(p.r)}>{rf(p.r)}{p.trade.result_r == null && ` (${p.trade.outcome})`}</span></>,
            }))} />
          </Card>
          <Card title="Drawdown" info="Distance en R entre le R cumulé et son plus haut précédent.">
            <LineChart label="Drawdown" area color="var(--neg)" height={180} empty="Aucun trade résolu" data={s.points.map(p => ({
              x: p.n, y: -p.dd,
              tip: <><b>{p.dd ? '-' + nf(p.dd) + ' R' : '0 R'}</b><span>Trade {p.n} · {dateFr(p.trade.trade_date)}</span></>,
            }))} />
          </Card>
          <Card title="R par mois" info="Somme des R de chaque mois.">
            <BarChart label="R par mois" height={180} empty="Aucun trade résolu" data={s.months.map(m => ({
              label: m.label, value: m.r,
              tip: <><b>{rf(m.r)}</b><span>{m.label} · {m.trades} trade{m.trades > 1 ? 's' : ''}</span><span>WR {m.wins + m.losses ? Math.round(m.wins / (m.wins + m.losses) * 100) + ' %' : '—'}</span></>,
            }))} />
          </Card>
        </div>

        <div className="charts">
          <Card title="Distribution des R" info="Nombre de trades par résultat en R (arrondi à 0,5 R).">
            <BarChart label="Nombre de trades par résultat en R" height={180} empty="Aucun trade résolu" data={histogram(s)} />
          </Card>
          <Card title="Calendrier" info="Une case par jour tradé : vert si la journée est positive, rouge si elle est négative. Plus la couleur est forte, plus le R du jour est grand. Touche ou survole une case pour le détail.">
            <CalendarHeatmap days={dailyR(s)} />
          </Card>
        </div>

        <Card wide title="Détail" info="Régularité, gains et pertes, rythme mensuel. Les définitions des indicateurs sont dépliables sous les chiffres.">
          <div className="detail">
            <section>
              <h3>Régularité</h3>
              <Row label="Sharpe par trade" value={nf(s.sharpe)} />
              <Row label="Sortino par trade" value={nf(s.sortino)} />
              <Row label="SQN" value={s.sqn === null ? '—' : `${nf(s.sqn)} · ${sqnLabel(s.sqn)}`} />
              <Row label="Recovery factor" value={nf(s.recovery)} />
            </section>
            <section>
              <h3>Gagnants et perdants</h3>
              <Row label="Gain moyen" value={rf(s.avgWin)} cls={s.avgWin === null ? '' : 'pos'} />
              <Row label="Perte moyenne" value={s.avgLoss === null ? '—' : '-' + nf(s.avgLoss) + ' R'} cls={s.avgLoss === null ? '' : 'neg'} />
              <Row label="Gain moyen ÷ perte moyenne" value={nf(s.payoff)} />
              <Row label="Série gagnante max" value={String(s.maxWinStreak)} />
              <Row label="Série perdante max" value={String(s.maxLossStreak)} />
              <Row label="Série en cours sans perte" value={`${s.currentNoLoss} trade${s.currentNoLoss > 1 ? 's' : ''} · ${s.currentNoLosingDay} jour${s.currentNoLosingDay > 1 ? 's' : ''}`} />
            </section>
            <section>
              <h3>Mois</h3>
              <Row label="R moyen par mois" value={rf(s.avgRPerMonth)} cls={tone(s.avgRPerMonth)} />
              <Row label="Trades moyens par mois" value={nf(s.avgTradesPerMonth, 1)} />
              <Row label="Mois perdants" value={`${s.losingMonths} / ${s.months.length}`} />
              <Row label="Mois sous 50 % de WR" value={`${s.monthsUnder50} / ${s.months.length}`} />
            </section>
          </div>
          <details className="defs">
            <summary>Définitions</summary>
            <dl>
              <dt>Sharpe</dt><dd>R moyen ÷ écart-type des R.</dd>
              <dt>Sortino</dt><dd>Comme le Sharpe, mais ne pénalise que les pertes.</dd>
              <dt>SQN (Van Tharp)</dt><dd>√(trades, max 100) × R moyen ÷ écart-type. Au-dessus de 2,5 c'est bon, au-dessus de 3 excellent.</dd>
              <dt>Recovery factor</dt><dd>Net R ÷ drawdown max.</dd>
              <dt>Séries</dt><dd>Trades consécutifs : un BE coupe la série.</dd>
              <dt>Mois</dt><dd>Calculés sur les mois qui ont au moins un trade résolu.</dd>
            </dl>
          </details>
        </Card>
      </div>}
    </div>
  )
}

// Bulle d'explication : nommée d'après sa carte, une seule ouverte à la fois,
// fermée par Échap (le focus revient sur le bouton) ou par un clic ailleurs.
const INFO_OPENED = 'backtest:info-opened'

export function Info({ text, label }: { text: string; label: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!btn.current?.contains(t) && !pop.current?.contains(t)) setOpen(false)
    }
    const onOther = (e: Event) => { if ((e as CustomEvent<string>).detail !== id) close() }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    window.addEventListener(INFO_OPENED, onOther)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener(INFO_OPENED, onOther)
    }
  }, [open, id])

  function toggle() {
    if (!open) window.dispatchEvent(new CustomEvent(INFO_OPENED, { detail: id }))
    setOpen(!open)
  }
  return <>
    <button ref={btn} type="button" className="info-btn" aria-label={`Explication : ${label}`} aria-expanded={open} aria-controls={open ? id : undefined} onClick={toggle}><InfoIcon /></button>
    {open && <div ref={pop} id={id} className="info-pop" role="note">{text}</div>}
  </>
}

function Kpi({ title, info, children }: { title: string; info: string; children: ReactNode }) {
  return (
    <div className="kpi">
      <dt className="kpi-head"><span>{title}</span><Info text={info} label={title} /></dt>
      <dd className="kpi-body">{children}</dd>
    </div>
  )
}

export function Card({ title, info, children, wide }: { title: string; info: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={'card block' + (wide ? ' wide' : '')}>
      <div className="block-head"><h2>{title}</h2><Info text={info} label={title} /></div>
      {children}
    </div>
  )
}

function Row({ label, value, cls = '' }: { label: string; value: string; cls?: string }) {
  return <div className="stat-row"><span className="muted">{label}</span><b className={cls}>{value}</b></div>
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
