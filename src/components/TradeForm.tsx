import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { TradeInput } from '../lib/api'
import { rObtenu, rSansBe } from '../lib/r'
import type { CustomValue, Field, Outcome, OutcomeNoBe, Trade } from '../lib/types'
import { Chips, isEmpty, ValueInput } from './ValueInput'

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

const fmtR = (r: number | null) => (r === null ? '—' : (r > 0 ? '+' : '') + r.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' R')

export function TradeForm({ fields, sessionId, editing, onSubmit, onCancelEdit }: {
  fields: Field[]
  sessionId: string
  editing: Trade | null
  onSubmit: (t: TradeInput, id: string | null) => Promise<void>
  onCancelEdit: () => void
}) {
  const [d, setD] = useState<Draft>(() => emptyDraft())
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    setD(editing ? fromTrade(editing) : emptyDraft())
    setErrors([])
    if (editing) {
      formRef.current?.parentElement?.scrollTo({ top: 0, behavior: 'smooth' })
      formRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [editing])

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD(p => ({ ...p, [k]: v }))
  const setCustom = (id: string, v: CustomValue) => setD(p => ({ ...p, custom: { ...p.custom, [id]: v } }))

  const rTarget = Number(d.r_target.replace(',', '.'))
  const preview = d.outcome && rTarget > 0 ? { outcome: d.outcome, r_target: rTarget, outcome_no_be: d.outcome_no_be } : null

  async function submit(e?: FormEvent) {
    e?.preventDefault()
    const errs: string[] = []
    if (!d.trade_date) errs.push('Date')
    if (!d.direction) errs.push('Sens')
    if (!(rTarget > 0)) errs.push('R target (> 0)')
    if (!d.outcome) errs.push('Issue du trade')
    for (const f of fields) if (f.required && isEmpty(d.custom[f.id])) errs.push(f.label)
    setErrors(errs)
    if (errs.length) return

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
      if (!editing) setD(emptyDraft({ trade_date: d.trade_date, r_target: d.r_target }))
    } catch (err) {
      setErrors([(err as Error).message])
    } finally {
      setBusy(false)
    }
  }

  return (
    <form ref={formRef} className="card trade-form" onSubmit={submit}
      onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit() }}>
      <div className="form-title">
        <h3>{editing ? 'Modifier le trade' : 'Nouveau trade'}</h3>
        {editing && <button type="button" className="link" onClick={onCancelEdit}>Annuler</button>}
      </div>

      <div className="two">
        <label>Date *<input type="date" value={d.trade_date} onChange={e => set('trade_date', e.target.value)} /></label>
        <label>Heure<input type="time" value={d.trade_time} onChange={e => set('trade_time', e.target.value)} /></label>
      </div>

      <Group label="Sens *">
        <Chips options={['Long', 'Short']} value={d.direction} onChange={v => set('direction', v as Draft['direction'])} />
      </Group>

      <label>Screenshots TradingView
        <textarea rows={2} placeholder={'H1 : https://www.tradingview.com/x/...\nm1 : https://...'} value={d.tv_links} onChange={e => set('tv_links', e.target.value)} />
      </label>

      {fields.map(f => (
        <Group key={f.id} label={f.label + (f.required ? ' *' : '')}>
          {labelId => <ValueInput field={f} labelId={labelId} value={d.custom[f.id]} onChange={v => setCustom(f.id, v)} />}
        </Group>
      ))}

      <div className="sep" />

      <div className="two">
        <label>R target *<input inputMode="decimal" value={d.r_target} onChange={e => set('r_target', e.target.value)} placeholder="2" /></label>
        <label>R max observé<input inputMode="decimal" value={d.r_max} onChange={e => set('r_max', e.target.value)} /></label>
      </div>

      <Group label="Issue du trade *">
        <Chips options={['TP', 'SL', 'BE', 'Non résolu']} value={d.outcome} onChange={v => set('outcome', v as Outcome | null)} />
      </Group>

      {d.outcome === 'BE' && (
        <Group label="Issue sans BE">
          <Chips options={['TP', 'SL', 'Non résolu']} value={d.outcome_no_be} onChange={v => set('outcome_no_be', v as OutcomeNoBe | null)} />
        </Group>
      )}
      {d.outcome === 'Non résolu' && (
        <label>Fin d'observation<input type="time" value={d.end_time} onChange={e => set('end_time', e.target.value)} /></label>
      )}

      <label>Commentaire<textarea rows={2} value={d.comment} onChange={e => set('comment', e.target.value)} /></label>

      <div className="form-footer">
      <div className="r-preview">
        <span>R obtenu <b className={preview && (rObtenu(preview) ?? 0) < 0 ? 'neg' : 'pos'}>{fmtR(preview && rObtenu(preview))}</b></span>
        <span>R sans BE <b className={preview && (rSansBe(preview) ?? 0) < 0 ? 'neg' : 'pos'}>{fmtR(preview && rSansBe(preview))}</b></span>
      </div>

      {errors.length > 0 && <p className="error" role="alert">À compléter : {errors.join(', ')}</p>}
      <button className="primary" disabled={busy}>{editing ? 'Enregistrer les modifications' : 'Ajouter le trade'}</button>
      <span className="muted small center">Ctrl + Entrée pour valider</span>
      </div>
    </form>
  )
}

// Intitulé relié à son groupe de pastilles ou à son champ, pour les lecteurs d'écran.
function Group({ label, children }: { label: string; children: ReactNode | ((labelId: string) => ReactNode) }) {
  const id = useId()
  return (
    <div className="fld" role="group" aria-labelledby={id}>
      <span id={id}>{label}</span>
      {typeof children === 'function' ? children(id) : children}
    </div>
  )
}
