import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { TradeInput } from '../lib/api'
import { rObtenu, rSansBe } from '../lib/r'
import type { CustomValue, Field, Outcome, OutcomeNoBe, Trade } from '../lib/types'
import { Chips, isEmpty, isGrouped, ValueInput } from './ValueInput'
import { explain } from '../lib/errors'

interface Draft {
  trade_date: string
  trade_time: string
  direction: 'Long' | 'Short' | null
  tv_links: string
  r_target: string
  outcome: Outcome | null
  outcome_no_be: OutcomeNoBe | null
  r_max: string
  end_time: string
  comment: string
  custom: Record<string, CustomValue>
}

const today = () => new Date().toLocaleDateString('sv-SE') // AAAA-MM-JJ

// Au-delà, la liste des critères vides renverrait le bouton d'enregistrement trop bas.
const SHOWN_BLANKS = 4

function emptyDraft(keep?: Partial<Draft>): Draft {
  return {
    trade_date: keep?.trade_date ?? today(), trade_time: '', direction: null, tv_links: '',
    r_target: keep?.r_target ?? '', outcome: null, outcome_no_be: null, r_max: '', end_time: '', comment: '', custom: {},
  }
}

function fromTrade(t: Trade): Draft {
  return {
    trade_date: t.trade_date, trade_time: t.trade_time?.slice(0, 5) ?? '', direction: t.direction, tv_links: t.tv_links ?? '',
    r_target: String(t.r_target), outcome: t.outcome, outcome_no_be: t.outcome_no_be, r_max: t.r_max === null ? '' : String(t.r_max),
    end_time: t.end_time?.slice(0, 5) ?? '', comment: t.comment ?? '', custom: { ...t.custom },
  }
}

// Brouillon : un seul par session, gardé dans le navigateur jusqu'à l'enregistrement.
interface StoredDraft { d: Draft; at: number }
const draftKey = (sessionId: string) => `backtest:draft:${sessionId}`

function isDirty(d: Draft) {
  return Boolean(d.direction || d.trade_time || d.tv_links.trim() || d.outcome || d.r_max.trim() || d.end_time || d.comment.trim()
    || Object.values(d.custom).some(v => !isEmpty(v)))
}

function readDraft(sessionId: string): StoredDraft | null {
  try {
    const raw = localStorage.getItem(draftKey(sessionId))
    return raw ? JSON.parse(raw) as StoredDraft : null
  } catch { return null }
}

function writeDraft(sessionId: string, value: StoredDraft | null) {
  try {
    if (value) localStorage.setItem(draftKey(sessionId), JSON.stringify(value))
    else localStorage.removeItem(draftKey(sessionId))
  } catch { /* stockage indisponible : le brouillon vit seulement dans la page */ }
}

const fmtR = (r: number | null) => (r === null ? '—' : (r > 0 ? '+' : '') + r.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' R')
const heure = (ts: number) => new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

interface Missing { key: string; label: string }

export function TradeForm({ fields, sessionId, sessionName, lastTrade, editing, onSubmit, onCancelEdit }: {
  fields: Field[]
  sessionId: string
  sessionName: string
  lastTrade: Trade | null
  editing: Trade | null
  onSubmit: (t: TradeInput, id: string | null) => Promise<void>
  onCancelEdit: () => void
}) {
  const [d, setD] = useState<Draft>(() => emptyDraft())
  const [busy, setBusy] = useState(false)
  const [missing, setMissing] = useState<Missing[]>([])
  const [failure, setFailure] = useState<string | null>(null)
  const [restoredAt, setRestoredAt] = useState<number | null>(null)
  const [reused, setReused] = useState<number | null>(null)
  const [hydratedFor, setHydratedFor] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  // Chargement : le trade modifié, sinon le brouillon de la session.
  useEffect(() => {
    setMissing([])
    setFailure(null)
    setReused(null)
    if (editing) {
      setD(fromTrade(editing))
      setRestoredAt(null)
      setHydratedFor(null)
      formRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      return
    }
    const stored = readDraft(sessionId)
    if (stored && isDirty(stored.d)) {
      setD({ ...emptyDraft(), ...stored.d })
      setRestoredAt(stored.at)
    } else {
      setD(emptyDraft())
      setRestoredAt(null)
    }
    setHydratedFor(sessionId)
  }, [editing, sessionId])

  // Sauvegarde du brouillon à chaque changement (jamais pendant une modification).
  useEffect(() => {
    if (editing || hydratedFor !== sessionId) return
    if (!isDirty(d)) return writeDraft(sessionId, null)
    writeDraft(sessionId, { d, at: readDraft(sessionId)?.at ?? Date.now() })
  }, [d, editing, hydratedFor, sessionId])

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD(p => ({ ...p, [k]: v }))
  const setCustom = (id: string, v: CustomValue) => setD(p => ({ ...p, custom: { ...p.custom, [id]: v } }))

  const rTarget = Number(d.r_target.replace(',', '.'))
  const preview = d.outcome && rTarget > 0 ? { outcome: d.outcome, r_target: rTarget, outcome_no_be: d.outcome_no_be } : null
  const invalid = new Set(missing.map(m => m.key))
  // Critères laissés vides : pas une erreur (parfois il n'y a rien à mettre), un rappel au cas où.
  const blanks = fields.filter(f => isEmpty(d.custom[f.id]))
  const optionalBlanks = blanks.filter(f => !f.required)

  function focusField(key: string) {
    const box = formRef.current?.querySelector(`[data-field="${key}"]`)
    const target = box?.querySelector<HTMLElement>('button[tabindex="0"], input, select, textarea')
    target?.focus()
  }

  function clearDraft() {
    writeDraft(sessionId, null)
    setD(p => emptyDraft({ trade_date: p.trade_date, r_target: p.r_target }))
    setRestoredAt(null)
    setMissing([])
  }

  // Ne remplit que les critères encore vides : ce qui est déjà coché n'est jamais écrasé.
  function reuseContext() {
    if (!lastTrade) return
    const fill = Object.entries(lastTrade.custom).filter(([k, v]) => !isEmpty(v) && isEmpty(d.custom[k]) && fields.some(f => f.id === k))
    setD(p => ({ ...p, custom: { ...Object.fromEntries(fill), ...Object.fromEntries(Object.entries(p.custom).filter(([, v]) => !isEmpty(v))) } }))
    setReused(fill.length)
  }

  async function submit(e?: FormEvent) {
    e?.preventDefault()
    if (busy) return
    const miss: Missing[] = []
    if (!d.trade_date) miss.push({ key: 'trade_date', label: 'Date' })
    if (!d.direction) miss.push({ key: 'direction', label: 'Sens' })
    for (const f of fields) if (f.required && isEmpty(d.custom[f.id])) miss.push({ key: f.id, label: f.label })
    if (!(rTarget > 0)) miss.push({ key: 'r_target', label: 'R target (> 0)' })
    if (!d.outcome) miss.push({ key: 'outcome', label: 'Issue du trade' })
    setMissing(miss)
    setFailure(null)
    if (miss.length) { focusField(miss[0].key); return }

    const custom: Record<string, CustomValue> = {}
    for (const [k, v] of Object.entries(d.custom)) if (!isEmpty(v)) custom[k] = v
    const rMax = d.r_max.trim() === '' ? null : Number(d.r_max.replace(',', '.'))

    setBusy(true)
    try {
      await onSubmit({
        session_id: editing?.session_id ?? sessionId,
        trade_date: d.trade_date,
        trade_time: d.trade_time || null,
        direction: d.direction!,
        tv_links: d.tv_links.trim() || null,
        r_target: rTarget,
        outcome: d.outcome!,
        outcome_no_be: d.outcome === 'BE' ? d.outcome_no_be : null,
        r_max: Number.isFinite(rMax) ? rMax : null,
        end_time: d.outcome === 'Non résolu' ? d.end_time || null : null,
        comment: d.comment.trim() || null,
        custom,
      }, editing?.id ?? null)
      if (!editing) {
        writeDraft(sessionId, null)
        setRestoredAt(null)
        setD(emptyDraft({ trade_date: d.trade_date, r_target: d.r_target }))
        requestAnimationFrame(() => focusField('direction'))
      }
    } catch (err) {
      setFailure(`${explain('enregistrer le trade', err)} Ton brouillon est gardé : rien n'est perdu.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form ref={formRef} className="saisie-body" onSubmit={submit} noValidate
      onKeyDown={e => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit() }
        else if (e.key === 'Escape' && editing) { e.preventDefault(); onCancelEdit() }
      }}>
      <section className="contexte" aria-labelledby="ctx-title">
        <div className="sec-head">
          <h2 id="ctx-title" className="sec-title">
            Contexte
            {fields.length > 0 && <span className="sec-count"><span className="num">{fields.length - blanks.length} / {fields.length}</span> renseignés</span>}
          </h2>
          {!editing && (
            <button type="button" className="quiet" disabled={!lastTrade} onClick={reuseContext}
              title={lastTrade ? 'Reprend les critères du dernier trade de la session, uniquement ceux qui sont encore vides' : "Aucun trade dans cette session pour l'instant"}>
              Reprendre le contexte du trade précédent
            </button>
          )}
          {reused !== null && <span className="reused muted small" role="status">{reused === 0 ? 'Rien à reprendre : les critères du trade précédent sont déjà renseignés ou vides.' : `${reused} critère${reused > 1 ? 's' : ''} repris ; ceux déjà renseignés n'ont pas changé.`}</span>}
        </div>

        {restoredAt !== null && (
          <p className="draft-note">
            Brouillon restauré · noté à {heure(restoredAt)}
            <button type="button" className="link" onClick={clearDraft}>Effacer le brouillon</button>
          </p>
        )}

        <div className="base-row">
          <label data-field="trade_date">Date *
            <input type="date" value={d.trade_date} aria-invalid={invalid.has('trade_date') || undefined} onChange={e => set('trade_date', e.target.value)} />
          </label>
          <label>Heure<input type="time" value={d.trade_time} onChange={e => set('trade_time', e.target.value)} /></label>
          <Group label="Sens *" fieldKey="direction" invalid={invalid.has('direction')}>
            <Chips options={['Long', 'Short']} shortcuts={{ l: 'Long', s: 'Short' }} value={d.direction} onChange={v => set('direction', v as Draft['direction'])} />
          </Group>
          <label className="links-fld">Screenshots TradingView
            <textarea rows={2} placeholder={'H1 : https://www.tradingview.com/x/...\nm1 : https://...'} value={d.tv_links} onChange={e => set('tv_links', e.target.value)} />
          </label>
        </div>

        {fields.length === 0
          ? <p className="muted empty-criteria">Aucun critère pour l'instant. Crée tes colonnes dans <Link to="/colonnes">Colonnes</Link>, elles apparaîtront ici.</p>
          : (
            <div className="criteria">
              {fields.map(f => (
                <Group key={f.id} fieldKey={f.id} label={f.label + (f.required ? ' *' : '')} invalid={invalid.has(f.id)} blank={isEmpty(d.custom[f.id])}
                  wide={(f.type === 'select' || f.type === 'multiselect') && isGrouped(f.options)}>
                  {labelId => <ValueInput field={f} labelId={labelId} value={d.custom[f.id]} onChange={v => setCustom(f.id, v)} />}
                </Group>
              ))}
            </div>
          )}
      </section>

      <aside className="resultat" aria-labelledby="res-title">
        <h2 id="res-title" className="sec-title">Résultat</h2>

        <div className="two">
          <label data-field="r_target">R target *
            <input inputMode="decimal" value={d.r_target} placeholder="ex. 2" aria-invalid={invalid.has('r_target') || undefined} onChange={e => set('r_target', e.target.value)} />
          </label>
          <label>R max observé<input inputMode="decimal" value={d.r_max} onChange={e => set('r_max', e.target.value)} /></label>
        </div>

        <Group label="Issue du trade *" fieldKey="outcome" invalid={invalid.has('outcome')}>
          <Chips options={['TP', 'SL', 'BE', 'Non résolu']} shortcuts={{ t: 'TP', s: 'SL', b: 'BE', n: 'Non résolu' }}
            value={d.outcome} onChange={v => set('outcome', v as Outcome | null)} />
        </Group>

        {d.outcome === 'BE' && (
          <Group label="Issue sans BE" fieldKey="outcome_no_be">
            <Chips options={['TP', 'SL', 'Non résolu']} shortcuts={{ t: 'TP', s: 'SL', n: 'Non résolu' }}
              value={d.outcome_no_be} onChange={v => set('outcome_no_be', v as OutcomeNoBe | null)} />
          </Group>
        )}
        {d.outcome === 'Non résolu' && (
          <label>Fin d'observation<input type="time" value={d.end_time} onChange={e => set('end_time', e.target.value)} /></label>
        )}

        <label>Commentaire<textarea rows={3} value={d.comment} onChange={e => set('comment', e.target.value)} /></label>

        <div className="r-preview">
          <span>R obtenu <b className={preview && (rObtenu(preview) ?? 0) < 0 ? 'neg' : preview ? 'pos' : ''}>{fmtR(preview && rObtenu(preview))}</b></span>
          <span>R sans BE <b className={preview && (rSansBe(preview) ?? 0) < 0 ? 'neg' : preview ? 'pos' : ''}>{fmtR(preview && rSansBe(preview))}</b></span>
        </div>

        {fields.length > 0 && missing.length === 0 && (
          optionalBlanks.length === 0
            ? <p className="blanks done">Tous les critères sont renseignés.</p>
            : (
              <p className="blanks">
                <span className="blanks-lead">Laissé{optionalBlanks.length > 1 ? 's' : ''} vide{optionalBlanks.length > 1 ? 's' : ''} ({optionalBlanks.length}) :</span>{' '}
                {optionalBlanks.slice(0, SHOWN_BLANKS).map((f, i) => (
                  <span key={f.id}>{i > 0 && ', '}<button type="button" className="link blank-link" onClick={() => focusField(f.id)}>{f.label}</button></span>
                ))}
                {optionalBlanks.length > SHOWN_BLANKS && <> et {optionalBlanks.length - SHOWN_BLANKS} autre{optionalBlanks.length - SHOWN_BLANKS > 1 ? 's' : ''}, marqués d'un anneau vide.</>}
              </p>
            )
        )}
        {missing.length > 0 && (
          <p className="error" role="alert">
            À compléter :{' '}
            {missing.map((m, i) => (
              <span key={m.key}>{i > 0 && ', '}<button type="button" className="link err-link" onClick={() => focusField(m.key)}>{m.label}</button></span>
            ))}
          </p>
        )}
        {failure && <p className="error" role="alert">{failure}</p>}

        {lastTrade && !editing && (() => {
          const r = rObtenu(lastTrade)
          return <p className="last-trade muted small">Dernier trade de la session : {lastTrade.direction} · {lastTrade.outcome}{r === null ? '' : <> · <b className={r < 0 ? 'neg' : r > 0 ? 'pos' : ''}>{fmtR(r)}</b></>}</p>
        })()}

        <button className="primary submit" disabled={busy}>
          {busy ? 'Enregistrement…' : editing ? 'Enregistrer les modifications' : `Ajouter à « ${sessionName} »`}
        </button>
        {editing && <button type="button" className="link" onClick={onCancelEdit}>Annuler la modification</button>}
        <p className="hint">
          <kbd>Ctrl</kbd> + <kbd>Entrée</kbd> ajoute le trade{editing && <> · <kbd>Échap</kbd> annule</>}<br />
          Sur une pastille : flèches pour parcourir, lettre ou chiffre affiché pour cocher
        </p>
      </aside>
    </form>
  )
}

// Intitulé relié à son groupe de pastilles ou à son champ, pour les lecteurs d'écran.
function Group({ label, fieldKey, invalid, wide, blank, children }: {
  label: string
  fieldKey: string
  invalid?: boolean
  wide?: boolean
  blank?: boolean   // critère sans réponse : anneau vide ; avec réponse : point cobalt
  children: ReactNode | ((labelId: string) => ReactNode)
}) {
  const id = useId()
  return (
    <div className={'fld' + (wide ? ' wide' : '') + (invalid ? ' invalid' : '') + (blank === undefined ? '' : blank ? ' blank' : ' answered')} role="group" aria-labelledby={id} data-field={fieldKey}>
      <span id={id}>
        {blank !== undefined && <span className="fld-mark" aria-hidden="true" />}
        {label}
        {blank && !invalid && <span className="sr-only"> (vide)</span>}
        {invalid && <span className="fld-flag"> · à compléter</span>}
      </span>
      {typeof children === 'function' ? children(id) : children}
    </div>
  )
}
