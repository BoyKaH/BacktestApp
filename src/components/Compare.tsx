import { useMemo, useState } from 'react'
import { groupBy, NONE, type Dimension, type Group } from '../lib/breakdown'
import { applyCriteria, type Filters } from '../lib/filters'
import { nf, nTrades, pct, rf, tone } from '../lib/format'
import { modeKey } from '../lib/mode'
import { computeStats, type RMode } from '../lib/stats'
import type { Trade } from '../lib/types'
import { Card } from '../pages/Dashboard'

const KEY = 'backtestapp.compare.dim'
const FEW = 20   // sous ce nombre de trades, on ne conclut pas
const BUILT_IN = ['direction', 'weekday', 'hour', 'r_target', 'toi', 'toi:fav', 'toi:session', 'toi:window']

const INFO = `Chaque valeur de la colonne avec son expectancy (R moyen par trade) et la fourchette où se situe probablement la vraie moyenne (95 %). Une valeur n'est colorée que si toute sa fourchette est du même côté de zéro, avec au moins ${FEW} trades. Quand la colonne n'a que deux valeurs, la phrase compare leurs moyennes : elle ne conclut que si la fourchette de l'écart ne passe pas par zéro, avec ${FEW} trades de chaque côté. Les trades « ${NONE} » n'entrent pas dans la phrase.`

/** Les valeurs d'une colonne côte à côte (ex. dans le plan / hors plan), et ce que leur écart permet de dire. */
export function Compare({ dims, periodTrades, criteria, mode }: { dims: Dimension[]; periodTrades: Trade[]; criteria: Filters['criteria']; mode: RMode }) {
  const [key, setKeyState] = useState<string | null>(() => { try { return localStorage.getItem(modeKey(KEY)) } catch { return null } })
  const setKey = (k: string) => { setKeyState(k); try { localStorage.setItem(modeKey(KEY), k) } catch { /* retenu pour cette visite */ } }

  // Sans choix : la colonne qui parle du plan, sinon la première colonne à toi. Un filtre ne la change jamais.
  const dim = dims.find(d => d.key === key)
    ?? dims.find(d => /plan/i.test(d.label))
    ?? dims.find(d => !BUILT_IN.includes(d.key))
    ?? dims[0]

  // Les autres filtres s'appliquent ; celui de la colonne comparée non, sinon on n'en verrait qu'une valeur.
  const ignored = dim && (criteria?.[dim.key]?.length ?? 0) > 0
  const filtering = Object.entries(criteria ?? {}).some(([k, v]) => v.length && k !== dim?.key)
  const trades = useMemo(() => (dim ? applyCriteria(periodTrades, criteria, dims, dim.key) : []), [periodTrades, criteria, dims, dim])
  const groups = useMemo(() => (dim ? groupBy(trades, dim, mode) : []), [trades, dim, mode])
  const resolved = useMemo(() => computeStats(trades, mode).counted, [trades, mode])
  if (!dim) return null

  const named = groups.filter(g => g.value !== NONE && g.stats.counted > 0)
  // Une case à cocher dit « Oui / Non » : on nomme la colonne pour que la phrase se lise seule.
  const name = (v: string) => (v === 'Oui' ? dim.label : v === 'Non' ? (/plan/i.test(dim.label) ? 'Hors plan' : `${dim.label} : non`) : v)

  return (
    <Card wide title="Comparer" info={INFO}>
      <div className="compare">
        <p className="compare-scope">
          <label className="inline">selon
            <select aria-label="Comparer selon" value={dim.key} onChange={e => setKey(e.target.value)}>
              {dims.map(d => <option key={d.key} value={d.key}>{d.label}</option>)}
            </select>
          </label>
          <span className="muted small">
            sur {nTrades(resolved)} résolu{resolved > 1 ? 's' : ''}{ignored && ` · ton filtre « ${dim.label} » est mis de côté ici`}
          </span>
        </p>

        <div role="status">
          {named.length < 2
            ? <p className="muted">
                {named.length === 1 ? `Seul « ${name(named[0].value)} » a des trades résolus` : `Aucune valeur de « ${dim.label} » n'a de trade résolu`}
                {filtering ? ' avec tes autres filtres : retires-en un pour comparer.' : ' pour l’instant : il en faut deux pour comparer.'}
              </p>
            : named.length === 2 && !dim.multi && <Verdict a={named[0]} b={named[1]} name={name} />}
        </div>

        {groups.length > 0 && (
          <table className="trades breakdown compare-values">
            <thead>
              <tr><th scope="col">{dim.label}</th><th scope="col">Trades</th><th scope="col">Expectancy</th><th scope="col">Win rate</th><th scope="col">Net R</th></tr>
            </thead>
            <tbody>
              {groups.map(g => {
                const s = g.stats, few = s.counted < FEW
                const sure = !few && s.expLow !== null && (s.expLow > 0 || s.expHigh! < 0)
                return (
                  <tr key={g.value} className={few ? 'small-sample' : ''}>
                    <th scope="row" className={g.value === NONE ? 'muted' : ''}>{g.value}{few && <span className="sr-only"> (peu de trades)</span>}</th>
                    <td data-label="Trades">{s.counted}{s.total > s.counted && <span className="muted"> (+{s.total - s.counted})</span>}</td>
                    <td data-label="Expectancy">
                      <b className={sure ? tone(s.expectancy) : ''}>{rf(s.expectancy)}</b>
                      {s.expLow !== null && <span className="range">{rf(s.expLow)} à {rf(s.expHigh)}</span>}
                    </td>
                    <td data-label="Win rate">
                      {pct(s.winRate)}
                      {s.wrLow !== null && s.wrHigh !== null && <span className="range">{Math.round(s.wrLow * 100)}–{Math.round(s.wrHigh * 100)} %</span>}
                    </td>
                    <td data-label="Net R" className={few ? '' : tone(s.netR)}>{rf(s.netR)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}

        <p className="muted small">
          {dim.multi && 'Choix multiples : un trade compte dans chaque valeur cochée. '}
          Lignes grisées : moins de {FEW} trades.
        </p>
      </div>
    </Card>
  )
}

// L'écart entre deux moyennes, avec sa propre fourchette (les deux incertitudes s'ajoutent).
export function Verdict({ a, b, name }: { a: Group; b: Group; name: (v: string) => string }) {
  const [win, lose] = a.stats.expectancy! >= b.stats.expectancy! ? [a, b] : [b, a]
  const w = win.stats, l = lose.stats
  const thin = [win, lose].find(g => g.stats.expLow === null)
  if (thin) return <p className="compare-verdict"><b>Pas encore concluant :</b> « {name(thin.value)} » n'a qu'un trade résolu.</p>

  const gap = w.expectancy! - l.expectancy!
  const half = Math.hypot(w.expHigh! - w.expectancy!, l.expHigh! - l.expectancy!)
  const enough = Math.min(w.counted, l.counted) >= FEW
  const range = <>entre <span className="num">{rf(gap - half)}</span> et <span className="num">{rf(gap + half)}</span></>

  if (enough && gap - half > 0) return (
    <p className="compare-verdict"><b>« {name(win.value)} »</b> fait <b className="pos">{nf(gap)} R de plus</b> par trade que « {name(lose.value)} » ({range}).</p>
  )
  return (
    <p className="compare-verdict">
      <b>Pas encore concluant.</b>{' '}
      {gap === 0 ? <>Même moyenne pour « {name(win.value)} » et « {name(lose.value)} »</> : <>« {name(win.value)} » devance « {name(lose.value)} » de <span className="num">{nf(gap)} R</span> par trade</>}
      {gap - half > 0 ? <> ({range}).</> : <>, mais l'écart réel peut se situer {range}, zéro compris.</>}
      {!enough && <> Il faut au moins {FEW} trades de chaque côté (« {name((w.counted < l.counted ? win : lose).value)} » en a {Math.min(w.counted, l.counted)}).</>}
    </p>
  )
}
