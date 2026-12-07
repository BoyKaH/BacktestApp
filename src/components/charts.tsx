import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { dateFr, fmtSigned as signed } from '../lib/format'

// Petits graphiques SVG faits maison : une seule série, axe unique,
// grille discrète, info-bulle au survol.

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(600)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

function niceTicks(min: number, max: number, count = 4) {
  if (min === max) { min -= 1; max += 1 }
  const raw = (max - min) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => raw <= s) ?? raw
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000)
  return ticks
}

const fmt = signed
const M = { top: 12, right: 14, bottom: 26, left: 44 }

export interface SeriesPoint { x: number; y: number; tip: ReactNode }

function Tooltip({ x, y, w, children }: { x: number; y: number; w: number; children: ReactNode }) {
  const left = x > w - 180 ? x - 170 : x + 12
  return <div className="chart-tip" role="status" style={{ left, top: Math.max(0, y - 10) }}>{children}</div>
}

// Clavier : le graphique prend le focus, les flèches passent d'un point à l'autre.
function keyboard(hover: number | null, setHover: (i: number | null) => void, first: number, last: number) {
  return {
    tabIndex: 0,
    onBlur: () => setHover(null),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Escape') return setHover(null)
      const to = e.key === 'ArrowRight' ? (hover === null ? first : hover + 1)
        : e.key === 'ArrowLeft' ? (hover === null ? last : hover - 1)
        : e.key === 'Home' ? first : e.key === 'End' ? last : null
      if (to === null) return
      e.preventDefault()
      setHover(Math.max(first, Math.min(last, to)))
    },
  }
}

// Courbe (équité) ou aire (drawdown)
export function LineChart({ label, data, height = 220, color = 'var(--series)', area = false, empty = 'Pas de données', domain, xMaxFixed }: {
  label: string   // nom du graphique, lu à la place du dessin
  data: SeriesPoint[]; height?: number; color?: string; area?: boolean | 'sign'; empty?: string
  domain?: [number, number]   // échelle Y imposée (petits multiples comparables)
  xMaxFixed?: number
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const clip = useId()
  if (data.length === 0) return <div ref={ref} className="chart-empty" style={{ height }}>{empty}</div>

  const pts = [{ x: 0, y: 0, tip: null }, ...data]
  const ys = pts.map(p => p.y)
  const ticks = niceTicks(Math.min(0, ...ys, ...(domain ?? [])), Math.max(0, ...ys, ...(domain ?? [])))
  const yMin = ticks[0], yMax = ticks[ticks.length - 1]
  const iw = width - M.left - M.right, ih = height - M.top - M.bottom
  const xMax = Math.max(1, xMaxFixed ?? pts[pts.length - 1].x)
  const sx = (x: number) => M.left + (x / xMax) * iw
  const sy = (y: number) => M.top + (1 - (y - yMin) / (yMax - yMin)) * ih
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x)},${sy(p.y)}`).join('')
  const areaPath = `${line}L${sx(pts[pts.length - 1].x)},${sy(0)}L${sx(0)},${sy(0)}Z`
  const xTicks = niceTicks(0, xMax, Math.min(6, xMax)).filter(t => t >= 1 && t <= xMax && Number.isInteger(t))

  function move(e: React.PointerEvent<SVGRectElement>) {
    const px = e.clientX - (e.currentTarget.ownerSVGElement?.getBoundingClientRect().left ?? 0)
    const x = Math.round(((px - M.left) / iw) * xMax)
    setHover(Math.max(1, Math.min(data.length, x)))
  }
  const h = hover !== null ? data[hover - 1] : null

  return (
    <div ref={ref} className="chart" {...keyboard(hover, setHover, 1, data.length)}>
      <svg width={width} height={height} role="img" aria-label={`${label} : ${data.length} points, dernière valeur ${fmt(data[data.length - 1].y || 0)} R`}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={M.left} x2={width - M.right} y1={sy(t)} y2={sy(t)} className={t === 0 ? 'axis-zero' : 'grid'} />
            <text x={M.left - 8} y={sy(t)} className="tick" textAnchor="end" dominantBaseline="middle">{t.toLocaleString('fr-FR')}</text>
          </g>
        ))}
        {xTicks.map(t => <text key={t} x={sx(t)} y={height - 8} className="tick" textAnchor="middle">{t}</text>)}
        {area === 'sign' && (
          <>
            {/* Au-dessus de zéro : lavis vert ; en dessous : lavis vermillon. */}
            <clipPath id={clip + 'up'}><rect x={M.left} y={M.top} width={iw} height={Math.max(0, sy(0) - M.top)} /></clipPath>
            <clipPath id={clip + 'dn'}><rect x={M.left} y={sy(0)} width={iw} height={Math.max(0, M.top + ih - sy(0))} /></clipPath>
            <path d={areaPath} fill="var(--pos)" opacity={0.16} clipPath={`url(#${clip}up)`} />
            <path d={areaPath} fill="var(--neg)" opacity={0.16} clipPath={`url(#${clip}dn)`} />
          </>
        )}
        {area === true && <path d={areaPath} fill={color} opacity={0.18} />}
        <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
        {h && (
          <g>
            <line x1={sx(h.x)} x2={sx(h.x)} y1={M.top} y2={M.top + ih} className="crosshair" />
            <circle cx={sx(h.x)} cy={sy(h.y)} r={4.5} fill={color} stroke="var(--card)" strokeWidth={2} />
          </g>
        )}
        <rect x={M.left} y={M.top} width={iw} height={ih} fill="transparent" onPointerMove={move} onPointerLeave={() => setHover(null)} />
      </svg>
      {h && <Tooltip x={sx(h.x)} y={sy(h.y)} w={width}>{h.tip}</Tooltip>}
    </div>
  )
}

// Barres positives / négatives (R par mois, par jour…)
export function BarChart({ label, data, height = 220, empty = 'Pas de données' }: {
  label: string
  data: { label: string; value: number; tip: ReactNode; color?: string }[]; height?: number; empty?: string
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  if (data.length === 0) return <div ref={ref} className="chart-empty" style={{ height }}>{empty}</div>

  const ticks = niceTicks(Math.min(0, ...data.map(d => d.value)), Math.max(0, ...data.map(d => d.value)))
  const yMin = ticks[0], yMax = ticks[ticks.length - 1]
  const iw = width - M.left - M.right, ih = height - M.top - M.bottom
  const band = iw / data.length
  const bw = Math.min(48, Math.max(4, band * 0.62))
  const sy = (y: number) => M.top + (1 - (y - yMin) / (yMax - yMin)) * ih
  const every = Math.ceil(data.length / Math.max(1, Math.floor(iw / 56)))

  return (
    <div ref={ref} className="chart" {...keyboard(hover, setHover, 0, data.length - 1)}>
      <svg width={width} height={height} role="img" aria-label={`${label} : ${data.map(d => `${d.label} : ${d.value.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}`).join(', ')}`}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={M.left} x2={width - M.right} y1={sy(t)} y2={sy(t)} className={t === 0 ? 'axis-zero' : 'grid'} />
            <text x={M.left - 8} y={sy(t)} className="tick" textAnchor="end" dominantBaseline="middle">{t.toLocaleString('fr-FR')}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = M.left + band * i + band / 2
          const y0 = sy(0), y1 = sy(d.value)
          const top = Math.min(y0, y1), hgt = Math.max(1, Math.abs(y1 - y0))
          const r = Math.min(4, hgt, bw / 2)
          const x = cx - bw / 2
          // coin arrondi uniquement côté valeur, base droite sur l'axe
          const path = d.value >= 0
            ? `M${x},${y0}V${top + r}Q${x},${top} ${x + r},${top}H${x + bw - r}Q${x + bw},${top} ${x + bw},${top + r}V${y0}Z`
            : `M${x},${y0}V${top + hgt - r}Q${x},${top + hgt} ${x + r},${top + hgt}H${x + bw - r}Q${x + bw},${top + hgt} ${x + bw},${top + hgt - r}V${y0}Z`
          return (
            <g key={i}>
              <path d={path} fill={d.color ?? (d.value >= 0 ? 'var(--pos)' : 'var(--neg)')} opacity={hover === null || hover === i ? 1 : 0.55} />
              {i % every === 0 && <text x={cx} y={height - 8} className="tick" textAnchor="middle">{d.label}</text>}
              <rect x={M.left + band * i} y={M.top} width={band} height={ih} fill="transparent"
                onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} />
            </g>
          )
        })}
      </svg>
      {hover !== null && data[hover] && <Tooltip x={M.left + band * hover + band / 2} y={sy(Math.max(0, data[hover].value))} w={width}>{data[hover].tip}</Tooltip>}
    </div>
  )
}

// Bande de percentiles (Monte-Carlo) : zone P5–P95 + médiane
export function BandChart({ label, low, mid, high, height = 240, tip, step = 1 }: {
  label: string
  low: number[]; mid: number[]; high: number[]; height?: number; tip: (i: number) => ReactNode; step?: number
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const n = mid.length
  const ticks = niceTicks(Math.min(0, ...low), Math.max(0, ...high))
  const yMin = ticks[0], yMax = ticks[ticks.length - 1]
  const iw = width - M.left - M.right, ih = height - M.top - M.bottom
  const sx = (i: number) => M.left + (i / Math.max(1, n - 1)) * iw
  const sy = (y: number) => M.top + (1 - (y - yMin) / (yMax - yMin)) * ih
  const path = (ys: number[]) => ys.map((y, i) => `${i ? 'L' : 'M'}${sx(i)},${sy(y)}`).join('')
  const band = path(high) + low.map((y, i) => [i, y] as const).reverse().map(([i, y]) => `L${sx(i)},${sy(y)}`).join('') + 'Z'
  const xTicks = niceTicks(0, n - 1, 6).filter(t => t >= 0 && t <= n - 1 && Number.isInteger(t))
  return (
    <div ref={ref} className="chart" {...keyboard(hover, setHover, 0, n - 1)}>
      <svg width={width} height={height} role="img" aria-label={`${label} : médiane finale ${fmt(mid[n - 1])} R, entre ${fmt(low[n - 1])} et ${fmt(high[n - 1])} R`}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={M.left} x2={width - M.right} y1={sy(t)} y2={sy(t)} className={t === 0 ? 'axis-zero' : 'grid'} />
            <text x={M.left - 8} y={sy(t)} className="tick" textAnchor="end" dominantBaseline="middle">{t.toLocaleString('fr-FR')}</text>
          </g>
        ))}
        {xTicks.map(t => <text key={t} x={sx(t)} y={height - 8} className="tick" textAnchor="middle">{t * step}</text>)}
        <path d={band} fill="var(--series)" opacity={0.18} />
        <path d={path(mid)} fill="none" stroke="var(--series)" strokeWidth={2} />
        {hover !== null && <line x1={sx(hover)} x2={sx(hover)} y1={M.top} y2={M.top + ih} className="crosshair" />}
        {hover !== null && <circle cx={sx(hover)} cy={sy(mid[hover])} r={4.5} fill="var(--series)" stroke="var(--card)" strokeWidth={2} />}
        <rect x={M.left} y={M.top} width={iw} height={ih} fill="transparent"
          onPointerMove={e => {
            const px = e.clientX - (e.currentTarget.ownerSVGElement?.getBoundingClientRect().left ?? 0)
            setHover(Math.max(0, Math.min(n - 1, Math.round(((px - M.left) / iw) * (n - 1)))))
          }}
          onPointerLeave={() => setHover(null)} />
      </svg>
      {hover !== null && <Tooltip x={sx(hover)} y={sy(high[hover])} w={width}>{tip(hover)}</Tooltip>}
    </div>
  )
}

// Calendrier : une case par jour, couleur selon le R du jour
export function CalendarHeatmap({ days }: { days: Map<string, { r: number; n: number }> }) {
  const [picked, setPicked] = useState<string | null>(null)
  if (days.size === 0) return <div className="chart-empty" style={{ height: 120 }}>Aucun trade résolu</div>
  const keys = [...days.keys()].sort()
  const months: string[] = []
  const [y0, m0] = keys[0].split('-').map(Number), [y1, m1] = keys[keys.length - 1].split('-').map(Number)
  for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? (y++, m = 1) : m++) months.push(`${y}-${String(m).padStart(2, '0')}`)
  const maxAbs = Math.max(1, ...[...days.values()].map(d => Math.abs(d.r)))
  const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
  const one = picked ? days.get(picked) : undefined
  return (
    <>
    <p className="cal-detail" role="status">{one ? <><span className="num">{dateFr(picked!)}</span> : <b className={one.r > 0 ? 'pos' : one.r < 0 ? 'neg' : ''}>{fmt(one.r)} R</b> · {one.n} trade{one.n > 1 ? 's' : ''}</> : <span className="muted">Choisis un jour tradé pour son détail.</span>}</p>
    <div className="calendar">
      {months.slice(-12).map(mk => {
        const [y, m] = mk.split('-').map(Number)
        const first = (new Date(y, m - 1, 1).getDay() + 6) % 7
        const nDays = new Date(y, m, 0).getDate()
        const total = [...days].filter(([k]) => k.startsWith(mk)).reduce((a, [, d]) => a + d.r, 0)
        return (
          <div key={mk} className="cal-month">
            <div className="cal-title"><span>{MOIS[m - 1]} {y}</span><b className={total > 0 ? 'pos' : total < 0 ? 'neg' : ''}>{fmt(total)} R</b></div>
            <div className="cal-grid">
              {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={'h' + i} className="cal-head">{d}</span>)}
              {Array.from({ length: first }, (_, i) => <span key={'e' + i} />)}
              {Array.from({ length: nDays }, (_, i) => {
                const key = `${mk}-${String(i + 1).padStart(2, '0')}`
                const d = days.get(key)
                const a = d ? 0.15 + 0.3 * Math.min(1, Math.abs(d.r) / maxAbs) : 0
                const bg = !d ? undefined : d.r > 0 ? `color-mix(in srgb, var(--pos) ${Math.round(a * 100)}%, var(--surface))` : d.r < 0 ? `color-mix(in srgb, var(--neg) ${Math.round(a * 100)}%, var(--surface))` : 'var(--rule)'
                if (!d) return <span key={key} className="cal-day">{i + 1}</span>
                const detail = `${i + 1}/${m} : ${fmt(d.r)} R · ${d.n} trade${d.n > 1 ? 's' : ''}`
                return <button type="button" key={key} className={'cal-day has' + (picked === key ? ' picked' : '')} style={{ background: bg }}
                  title={detail} aria-label={detail} aria-pressed={picked === key} onClick={() => setPicked(key)}
                  onFocus={() => setPicked(key)}>{i + 1}</button>
              })}
            </div>
          </div>
        )
      })}
    </div>
    </>
  )
}

export { fmt as fmtSigned }
