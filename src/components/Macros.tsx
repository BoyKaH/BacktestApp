import { useMemo, useState } from 'react'
import { groupBy, NONE, TOI_KEYS, type Dimension } from '../lib/breakdown'
import { applyCriteria, type Filters } from '../lib/filters'
import { nf, pct, rf, tone } from '../lib/format'
import { modeKey } from '../lib/mode'
import type { RMode } from '../lib/stats'
import { convertHm, defaultToi, IN, OUT, saveToi, tzLabel, TZ_CHOICES, useToi, validHm, type ToiConfig, type ToiWindow } from '../lib/toi'
import type { Trade } from '../lib/types'
import { Card } from '../pages/Dashboard'
import { Verdict } from './Compare'
import { explain } from '../lib/errors'

const KEY = 'backtestapp.toi.view'
const FEW = 20
const VIEWS: [string, string][] = [['toi', 'Dans / hors'], ['toi:fav', 'Favorites'], ['toi:session', 'Par session'], ['toi:window', 'Par fenêtre']]

const INFO = `Compare les trades dont l'heure d'entrée tombe dans une de tes macros (fenêtres de temps, TOI) à ceux pris en dehors. Les fenêtres sont réglables : nom, heures, fuseau, favorites. L'heure d'été est prise en compte à la date de chaque trade. Les trades sans heure d'entrée sont à part. Lignes grisées : moins de ${FEW} trades résolus.`

/** Performances dans et hors des macros (TOI), avec le réglage des fenêtres. */
export function Macros({ dims, periodTrades, criteria, mode, initialView }: { dims: Dimension[]; periodTrades: Trade[]; criteria: Filters['criteria']; mode: RMode; initialView?: string }) {
  const storeKey = modeKey(KEY) + (initialView ? '.' + initialView : '')
  const [view, setViewState] = useState<string>(() => { try { return localStorage.getItem(storeKey) ?? initialView ?? 'toi' } catch { return initialView ?? 'toi' } })
  const setView = (v: string) => { setViewState(v); try { localStorage.setItem(storeKey, v) } catch { /* retenu pour cette visite */ } }
  const [editing, setEditing] = useState(false)
  const toi = useToi()

  const dim = dims.find(d => d.key === view) ?? dims.find(d => d.key === 'toi')
  // Les filtres de macro ne s'appliquent pas ici, sinon on ne verrait qu'un côté.
  const others = useMemo(() => Object.fromEntries(Object.entries(criteria ?? {}).filter(([k]) => !TOI_KEYS.includes(k))), [criteria])
  const ignored = Object.entries(criteria ?? {}).some(([k, v]) => TOI_KEYS.includes(k) && v.length)
  const trades = useMemo(() => applyCriteria(periodTrades, others, dims), [periodTrades, others, dims])
  const groups = useMemo(() => (dim ? groupBy(trades, dim, mode) : []), [trades, dim, mode])
  if (!dim) return null

  const inG = groups.find(g => g.value === IN), outG = groups.find(g => g.value === OUT)
  const noTime = trades.filter(t => !t.trade_time).length
  const active = toi.windows.filter(w => w.on).length

  return (
    <Card wide title="Macros (TOI)" info={INFO}>
      <div className="compare">
        <p className="compare-scope">
          <span className="seg" role="group" aria-label="Lecture des macros">
            {VIEWS.map(([k, l]) => <button key={k} type="button" className={dim.key === k ? 'on' : ''} aria-pressed={dim.key === k} onClick={() => setView(k)}>{l}</button>)}
          </span>
          <span className="muted small">
            {active} fenêtre{active > 1 ? 's' : ''} en heure de {tzLabel(toi.windowTz)} · heure saisie en heure de {tzLabel(toi.inputTz)}
            {ignored && ' · ton filtre de macro est mis de côté ici'}
          </span>
          <button type="button" className="link" aria-expanded={editing} onClick={() => setEditing(!editing)}>{editing ? 'Fermer le réglage' : 'Régler les macros'}</button>
        </p>

        {editing && <ToiSettings key={JSON.stringify(toi)} toi={toi} onDone={() => setEditing(false)} />}

        {dim.key === 'toi' && inG && outG && inG.stats.counted > 0 && outG.stats.counted > 0 &&
          <div role="status"><Verdict a={inG} b={outG} name={v => v} /></div>}

        {groups.length > 0 ? (
          <div className="table-wrap">
            <table className="trades breakdown compare-values">
              <thead>
                <tr><th scope="col">{dim.label}</th><th scope="col">Trades</th><th scope="col">Win rate</th><th scope="col">Net R</th><th scope="col">Expectancy</th><th scope="col">Profit factor</th></tr>
              </thead>
              <tbody>
                {groups.map(g => {
                  const s = g.stats, few = s.counted < FEW
                  const sure = !few && s.expLow !== null && (s.expLow > 0 || s.expHigh! < 0)
                  return (
                    <tr key={g.value} className={few ? 'small-sample' : ''}>
                      <th scope="row" className={g.value === NONE ? 'muted' : ''}>{g.value === NONE ? 'Sans heure d’entrée' : g.value}{few && <span className="sr-only"> (peu de trades)</span>}</th>
                      <td data-label="Trades">{s.counted}{s.total > s.counted && <span className="muted"> (+{s.total - s.counted})</span>}</td>
                      <td data-label="Win rate">{pct(s.winRate)}{s.wrLow !== null && s.wrHigh !== null && <span className="range">{Math.round(s.wrLow * 100)}–{Math.round(s.wrHigh * 100)} %</span>}</td>
                      <td data-label="Net R" className={few ? '' : tone(s.netR)}>{rf(s.netR)}</td>
                      <td data-label="Expectancy"><b className={sure ? tone(s.expectancy) : ''}>{rf(s.expectancy)}</b>{s.expLow !== null && <span className="range">{rf(s.expLow)} à {rf(s.expHigh)}</span>}</td>
                      <td data-label="Profit factor">{nf(s.profitFactor)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : <p className="muted">Aucun trade dans la sélection.</p>}

        <p className="muted small">
          {dim.multi && 'Fenêtres qui se chevauchent : un trade compte dans chacune. '}
          {noTime > 0 && `${noTime} trade${noTime > 1 ? 's' : ''} sans heure d'entrée ne ${noTime > 1 ? 'peuvent' : 'peut'} pas être classé${noTime > 1 ? 's' : ''}. `}
          Lignes grisées : moins de {FEW} trades.
        </p>
      </div>
    </Card>
  )
}

const newId = () => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)

function ToiSettings({ toi, onDone }: { toi: ToiConfig; onDone: () => void }) {
  const [d, setD] = useState<ToiConfig>(toi)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (i: number, patch: Partial<ToiWindow>) => setD({ ...d, windows: d.windows.map((w, j) => (j === i ? { ...w, ...patch } : w)) })
  // Changer le fuseau des fenêtres garde les mêmes moments : les heures sont converties.
  const changeWindowTz = (tz: string) => setD({ ...d, windowTz: tz, windows: d.windows.map(w => ({ ...w, start: convertHm(w.start, d.windowTz, tz), end: convertHm(w.end, d.windowTz, tz) })) })
  const bad = d.windows.some(w => !w.session.trim() || !validHm(w.start) || !validHm(w.end) || w.start === w.end)
  const other = d.inputTz !== d.windowTz ? d.inputTz : d.windowTz === 'Europe/Paris' ? 'America/New_York' : 'Europe/Paris'

  async function save() {
    setBusy(true); setError(null)
    try { await saveToi({ ...d, windows: d.windows.map(w => ({ ...w, session: w.session.trim() })) }); onDone() }
    catch (e) { setError(explain('enregistrer les macros', e)) }
    finally { setBusy(false) }
  }

  return (
    <div className="toi-settings">
      <div className="row-form">
        <label>Heure d'entrée saisie en
          <select value={d.inputTz} onChange={e => setD({ ...d, inputTz: e.target.value })}>
            {TZ_CHOICES.map(([k, l]) => <option key={k} value={k}>Heure de {l}</option>)}
          </select>
        </label>
        <label>Fenêtres données en
          <select value={d.windowTz} onChange={e => changeWindowTz(e.target.value)}>
            {TZ_CHOICES.map(([k, l]) => <option key={k} value={k}>Heure de {l}</option>)}
          </select>
        </label>
      </div>
      <div className="table-wrap">
        <table className="trades toi-table">
          <thead><tr><th scope="col">Active</th><th scope="col">Session</th><th scope="col">Début</th><th scope="col">Fin</th><th scope="col">Heure de {tzLabel(other)}</th><th scope="col">Favorite</th><th scope="col"><span className="sr-only">Supprimer</span></th></tr></thead>
          <tbody>
            {d.windows.map((w, i) => (
              <tr key={w.id} className={w.on ? '' : 'small-sample'}>
                <td><input type="checkbox" aria-label={`Fenêtre ${w.session} ${w.start} active`} checked={w.on} onChange={e => set(i, { on: e.target.checked })} /></td>
                <td><input aria-label="Session" value={w.session} onChange={e => set(i, { session: e.target.value })} style={{ width: 110 }} /></td>
                <td><input type="time" aria-label="Début" value={w.start} onChange={e => set(i, { start: e.target.value })} /></td>
                <td><input type="time" aria-label="Fin" value={w.end} onChange={e => set(i, { end: e.target.value })} /></td>
                <td className="muted num">{convertHm(w.start, d.windowTz, other)}-{convertHm(w.end, d.windowTz, other)}</td>
                <td><input type="checkbox" aria-label="Favorite" checked={w.fav} onChange={e => set(i, { fav: e.target.checked })} /></td>
                <td><button type="button" className="link" onClick={() => setD({ ...d, windows: d.windows.filter((_, j) => j !== i) })}>Supprimer</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row-form">
        <button type="button" onClick={() => setD({ ...d, windows: [...d.windows, { id: newId(), session: 'Nouvelle', start: '09:45', end: '10:15', fav: false, on: true }] })}>+ Ajouter une fenêtre</button>
        <button type="button" className="link" onClick={() => setD({ ...defaultToi(), inputTz: d.inputTz })}>Rétablir les fenêtres par défaut</button>
        <span style={{ flex: 1 }} />
        <button type="button" onClick={onDone}>Annuler</button>
        <button type="button" className="primary" disabled={busy || bad} onClick={save}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
      {bad && <p className="muted small">Chaque fenêtre a besoin d'un nom et d'un début différent de sa fin.</p>}
      <p className="muted small">Une fenêtre va du début inclus à la fin exclue ; elle peut passer minuit. La colonne « Heure de {tzLabel(other)} » est calculée pour aujourd'hui : elle bouge de une heure pendant les semaines où les heures d'été ne changent pas en même temps.</p>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}
