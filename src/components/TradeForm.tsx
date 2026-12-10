import { Fragment, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { TradeInput } from '../lib/api'
import { rObtenu, rSansBe } from '../lib/r'
import type { CustomValue, Field, Outcome, OutcomeNoBe, Trade } from '../lib/types'
import { Chips, isEmpty, isGrouped, ValueInput } from './ValueInput'
import { explain } from '../lib/errors'
import { useMode } from '../lib/mode'
import { scrollBehavior } from '../lib/motion'
import { isTouch, PHONE, useMedia } from '../lib/media'
import { hasCaptures } from '../lib/incomplete'
import { editKey, readDraft, writeDraft } from '../lib/drafts'
import { reloadLists, useListsStatus } from '../lib/lists'
import { dateFr, rf } from '../lib/format'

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
  contract: string      // backtest : contrat travaillé
  result: string        // journal : résultat en R
  custom: Record<string, CustomValue>
}

const today = () => new Date().toLocaleDateString('sv-SE') // AAAA-MM-JJ

// Au-delà, la liste des critères vides renverrait le bouton d'enregistrement trop bas.
const SHOWN_BLANKS = 4

// Journal : on note le trade du jour. Backtest : on rejoue le passé, la date vient du dernier trade saisi.
function emptyDraft(journal: boolean, keep?: Partial<Draft>): Draft {
  return {
    trade_date: keep?.trade_date ?? (journal ? today() : ''), trade_time: '', direction: null, tv_links: '',
    r_target: keep?.r_target ?? '', outcome: null, outcome_no_be: null, r_max: '', end_time: '', comment: '', contract: keep?.contract ?? '', result: '', custom: {},
  }
}

function fromTrade(t: Trade): Draft {
  return {
    trade_date: t.trade_date, trade_time: t.trade_time?.slice(0, 5) ?? '', direction: t.direction, tv_links: t.tv_links ?? '',
    r_target: t.r_target === null ? '' : String(t.r_target), result: String(rObtenu(t) ?? ''), outcome: t.outcome, outcome_no_be: t.outcome_no_be, r_max: t.r_max === null ? '' : String(t.r_max),
    end_time: t.end_time?.slice(0, 5) ?? '', comment: t.comment ?? '', contract: t.contract ?? '', custom: { ...t.custom },
  }
}

function isDirty(d: Draft) {
  return Boolean(d.direction || d.trade_time || d.tv_links.trim() || d.outcome || d.r_max.trim() || d.end_time || d.comment.trim() || d.result?.trim()
    || Object.values(d.custom).some(v => !isEmpty(v)))
}

// Noms cliquables séparés par des virgules ; la virgule ne passe jamais seule à la ligne.
function Named({ items, className, onPick }: { items: { key: string; label: string }[]; className: string; onPick: (key: string) => void }) {
  return items.map((m, i) => (
    <Fragment key={m.key}>
      {i > 0 && ' '}
      <span className="listed"><button type="button" className={'link ' + className} onClick={() => onPick(m.key)}>{m.label}</button>{i < items.length - 1 && ','}</span>
    </Fragment>
  ))
}

// Modification : un critère coché puis décoché ne compte pas comme un changement.
const answered = (d: Draft) => JSON.stringify({ ...d, custom: Object.entries(d.custom).filter(([, v]) => !isEmpty(v)).sort() })
const differs = (d: Draft, t: Trade) => answered(d) !== answered(fromTrade(t))

// Colonne « Timeframe — Type » : elle s'affiche en grille.
const isMatrix = (f: Field) => (f.type === 'select' || f.type === 'multiselect') && isGrouped(f.options)

const heure = (ts: number) => new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

interface Missing { key: string; label: string }

/** « 1,8 », « -1 », « +2 » → nombre ; vide ou signe seul (en cours de frappe) → null ; sinon NaN. */
function parseR(text: string): number | null {
  const s = text.trim().replace(/\s/g, '').replace(',', '.').replace('−', '-')
  if (s === '' || s === '-' || s === '+') return null
  return /^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : NaN
}

export function TradeForm({ fields, sessionId, sessionName, lastTrade, editing, editingNo = null, contracts = [], focusKey = null, onSubmit, onCancelEdit }: {
  fields: Field[]
  sessionId: string
  sessionName: string
  /** Le dernier trade saisi dans la session (et non le plus récent par sa date). */
  lastTrade: Trade | null
  editing: Trade | null
  editingNo?: number | null
  /** Contrats déjà notés dans la session, proposés à la saisie. */
  contracts?: string[]
  /** Champ à viser à l'ouverture d'une modification (trade « à compléter »). */
  focusKey?: string | null
  onSubmit: (t: TradeInput, id: string | null) => Promise<void>
  onCancelEdit: () => void
}) {
  const journal = useMode() === 'journal'
  const listsStatus = useListsStatus()
  const phone = useMedia(PHONE)
  const [d, setD] = useState<Draft>(() => emptyDraft(journal))
  const [busy, setBusy] = useState(false)
  const [tried, setTried] = useState(false)       // un enregistrement a été refusé : on signale ce qui manque
  const [armed, setArmed] = useState(false)       // abandon d'une modification : demandé une fois
  const [round, setRound] = useState(0)           // change après chaque ajout : les pastilles repartent de zéro
  const [failure, setFailure] = useState<string | null>(null)
  const [restoredAt, setRestoredAt] = useState<number | null>(null)
  const [reused, setReused] = useState<number | null>(null)
  const [hydratedFor, setHydratedFor] = useState<string | null>(null)
  const storeKey = editing ? editKey(editing.id) : sessionId
  const formRef = useRef<HTMLFormElement>(null)
  const more = useRef<HTMLDetailsElement>(null)

  // Chargement : le trade modifié (avec ce qui y avait été tapé sans l'enregistrer), sinon le brouillon de la session.
  useEffect(() => {
    setTried(false)
    setArmed(false)
    setFailure(null)
    setReused(null)
    if (editing) {
      if (more.current) more.current.open = true
      const stored = readDraft<Draft>(storeKey)
      const kept = stored?.base === JSON.stringify(editing) ? stored : null
      setD(kept ? { ...fromTrade(editing), ...kept.d } : fromTrade(editing))
      setRestoredAt(kept?.at ?? null)
      setHydratedFor(storeKey)
      if (focusKey) requestAnimationFrame(() => requestAnimationFrame(() => focusField(focusKey)))
      // Crayon : on montre le haut du trade, et le clavier entre dans le formulaire (Échap annule).
      else requestAnimationFrame(() => { window.scrollTo({ top: 0, behavior: scrollBehavior() }); focusField('direction', true) })
      return
    }
    const stored = readDraft<Draft>(sessionId)
    if (stored && isDirty(stored.d)) {
      setD({ ...emptyDraft(journal), ...stored.d })
      setRestoredAt(stored.at)
    } else {
      setD(emptyDraft(journal))
      setRestoredAt(null)
    }
    setHydratedFor(sessionId)
  }, [editing, sessionId, focusKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Backtest : on reprend là où l'on en était (date et contrat du dernier trade saisi).
  useEffect(() => {
    if (journal || editing || hydratedFor !== sessionId || !lastTrade) return
    setD(p => (p.trade_date && p.contract) ? p : { ...p, trade_date: p.trade_date || lastTrade.trade_date, contract: p.contract || (lastTrade.contract ?? '') })
  }, [lastTrade?.id, hydratedFor, editing, sessionId, journal]) // eslint-disable-line react-hooks/exhaustive-deps

  // Sauvegarde du brouillon à chaque changement, saisie neuve comme modification.
  useEffect(() => {
    if (hydratedFor !== storeKey) return
    if (editing ? !differs(d, editing) : !isDirty(d)) return writeDraft(storeKey, null)
    writeDraft(storeKey, { d, at: readDraft(storeKey)?.at ?? Date.now(), ...(editing ? { base: JSON.stringify(editing) } : {}) })
  }, [d, editing, hydratedFor, storeKey])

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD(p => ({ ...p, [k]: v }))
  const setCustom = (id: string, v: CustomValue) => setD(p => ({ ...p, custom: { ...p.custom, [id]: v } }))

  const rTarget = Number(d.r_target.replace(',', '.'))
  const preview = d.outcome && rTarget > 0 ? { outcome: d.outcome, r_target: rTarget, outcome_no_be: d.outcome_no_be } : null
  const result = parseR(d.result ?? '')
  // Journal : ce qui sera signalé « à compléter » si on enregistre maintenant.
  const later: Missing[] = !journal ? [] : [
    ...(result === null ? [{ key: 'result', label: 'Résultat' }] : []),
    ...(!hasCaptures(d.tv_links) ? [{ key: 'tv_links', label: 'Captures' }] : []),
    ...fields.filter(f => f.required && isEmpty(d.custom[f.id])).map(f => ({ key: f.id, label: f.label })),
  ]
  const rMax = parseR(d.r_max)
  // Ce qui empêche d'enregistrer, recalculé à chaque frappe.
  const blocking: Missing[] = [
    ...(!d.trade_date ? [{ key: 'trade_date', label: 'Date' }] : []),
    ...(journal && !d.trade_time ? [{ key: 'trade_time', label: 'Heure' }] : []),
    ...(!d.direction ? [{ key: 'direction', label: 'Sens' }] : []),
    // Journal : la date, l'heure et le sens suffisent ; le reste peut attendre.
    ...(journal
      ? (Number.isNaN(result) ? [{ key: 'result', label: 'Résultat (un nombre, ex. 1,8 ou -1)' }] : [])
      : [
          ...fields.filter(f => f.required && isEmpty(d.custom[f.id])).map(f => ({ key: f.id, label: f.label })),
          ...(!(rTarget > 0) ? [{ key: 'r_target', label: 'R target (> 0)' }] : []),
          ...(Number.isNaN(rMax) ? [{ key: 'r_max', label: 'R max (un nombre, ex. 2,4)' }] : []),
          ...(!d.outcome ? [{ key: 'outcome', label: 'Issue du trade' }] : []),
        ]),
  ]
  const missing = tried ? blocking : []
  const invalid = new Set(missing.map(m => m.key))
  const changed = editing !== null && differs(d, editing)
  useEffect(() => setArmed(false), [d])

  // Abandonner des changements demande une deuxième pression.
  function cancel() {
    if (changed && !armed) return setArmed(true)
    writeDraft(storeKey, null)
    onCancelEdit()
  }
  // Critères laissés vides : pas une erreur (parfois il n'y a rien à mettre), un rappel au cas où.
  const blanks = fields.filter(f => isEmpty(d.custom[f.id]))
  const optionalBlanks = blanks.filter(f => !f.required)

  function focusField(key: string, preventScroll = false) {
    const box = formRef.current?.querySelector(`[data-field="${key}"]`)
    const fold = box?.closest('details')
    if (fold) fold.open = true
    const target = box?.querySelector<HTMLElement>('button[tabindex="0"], input, select, textarea')
    target?.focus({ preventScroll })
  }

  function clearDraft() {
    writeDraft(storeKey, null)
    setD(p => editing ? fromTrade(editing) : emptyDraft(journal, { trade_date: p.trade_date, r_target: p.r_target, contract: p.contract }))
    setRestoredAt(null)
    setTried(false)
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
    setTried(true)
    setFailure(null)
    if (blocking.length) { focusField(blocking[0].key); return }

    const custom: Record<string, CustomValue> = {}
    for (const [k, v] of Object.entries(d.custom)) if (!isEmpty(v)) custom[k] = v
    const contract = d.contract.trim().toUpperCase()
    setTried(false)

    setBusy(true)
    try {
      await onSubmit({
        session_id: editing?.session_id ?? sessionId,
        trade_date: d.trade_date,
        trade_time: d.trade_time || null,
        direction: d.direction!,
        tv_links: d.tv_links.trim() || null,
        ...(journal
          // L'issue se déduit du signe du résultat ; « Non résolu » tant qu'il est vide.
          ? { result_r: result, r_target: null, outcome: result === null ? 'Non résolu' as const : result > 0 ? 'TP' as const : result < 0 ? 'SL' as const : 'BE' as const, outcome_no_be: null, r_max: null, end_time: null }
          : { r_target: rTarget, outcome: d.outcome!, outcome_no_be: d.outcome === 'BE' ? d.outcome_no_be : null, r_max: rMax, end_time: d.outcome === 'Non résolu' ? d.end_time || null : null }),
        comment: d.comment.trim() || null,
        // Envoyé seulement s'il y a quelque chose à écrire (ou à effacer) : sans la colonne en base, le reste s'enregistre.
        ...(!journal && (contract || editing?.contract) ? { contract: contract || null } : {}),
        custom,
      }, editing?.id ?? null)
      if (editing) writeDraft(storeKey, null)
      else {
        writeDraft(sessionId, null)
        setRestoredAt(null)
        setD(emptyDraft(journal, { trade_date: d.trade_date, r_target: d.r_target, contract }))
        setRound(r => r + 1)
        // Au clavier, on enchaîne sur le trade suivant ; au doigt, un focus ressemblerait à une réponse déjà cochée.
        if (!isTouch()) requestAnimationFrame(() => focusField('direction'))
        else (document.activeElement as HTMLElement | null)?.blur()
      }
    } catch (err) {
      setFailure(`${explain('enregistrer le trade', err)} Ton brouillon est gardé : rien n'est perdu.`)
    } finally {
      setBusy(false)
    }
  }

  const compact = journal && phone

  const dateFld = (
    <label data-field="trade_date">Date *
      <input type="date" value={d.trade_date} aria-invalid={invalid.has('trade_date') || undefined} onChange={e => set('trade_date', e.target.value)} />
    </label>
  )
  const timeFld = (
    <label data-field="trade_time">Heure{journal ? ' *' : ''}
      <input type="time" value={d.trade_time} aria-invalid={invalid.has('trade_time') || undefined} onChange={e => set('trade_time', e.target.value)} />
    </label>
  )
  const contractFld = journal ? null : (
    <label data-field="contract">Contrat
      <input list="contracts" value={d.contract} placeholder="ex. MNQZ2026" autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={e => set('contract', e.target.value.toUpperCase())} />
      <datalist id="contracts">{contracts.map(c => <option key={c} value={c} />)}</datalist>
    </label>
  )
  const directionFld = (
    <Group key={'direction' + round} label="Sens *" fieldKey="direction" invalid={invalid.has('direction')}>
      <Chips options={['Long', 'Short']} shortcuts={{ l: 'Long', s: 'Short' }} value={d.direction} onChange={v => set('direction', v as Draft['direction'])} />
    </Group>
  )
  const linksFld = (
    <label className="links-fld" data-field="tv_links">Screenshots TradingView
      <textarea rows={2} placeholder={'H1 : https://www.tradingview.com/x/...\nm1 : https://...'} value={d.tv_links} onChange={e => set('tv_links', e.target.value)} />
    </label>
  )
  const commentFld = <label>Commentaire<textarea rows={3} value={d.comment} onChange={e => set('comment', e.target.value)} /></label>

  const criteria = fields.length === 0
    ? <p className="muted empty-criteria">Aucun critère pour l'instant. Crée tes colonnes dans <Link to="/colonnes">Colonnes</Link>, elles apparaîtront ici.</p>
    : (
      <div className="criteria">
        {listsStatus === 'error' && (
          <p className="error criteria-error" role="alert">Listes communes non chargées : les précisions (Bullish, Bearish…) ne sont pas proposées pour l'instant.{' '}
            <button type="button" className="link" onClick={() => void reloadLists()}>Réessayer</button></p>
        )}
        {fields.map((f, i) => (
          <Fragment key={f.id + ':' + round}>
            {/* Une grille ouvre sa rangée : à côté d'un Oui / Non, elle laisserait un grand vide sous lui. */}
            {i > 0 && isMatrix(f) && !isMatrix(fields[i - 1]) && <span className="criteria-break" aria-hidden="true" />}
            <Group fieldKey={f.id} label={f.label + (f.required && !journal ? ' *' : '')} invalid={invalid.has(f.id)} blank={isEmpty(d.custom[f.id])} todo={journal && f.required}
              wide={isMatrix(f)} weight={Math.max(2, f.options.length)}>
              {labelId => <ValueInput field={f} labelId={labelId} direction={d.direction} value={d.custom[f.id]} onChange={v => setCustom(f.id, v)} />}
            </Group>
          </Fragment>
        ))}
      </div>
    )

  const contextHead = (
    <div className="sec-head">
      <h2 id="ctx-title" className="sec-title">
        Contexte
        {fields.length > 0 && <span className="sec-count"><span className="num">{fields.length - blanks.length} / {fields.length}</span> renseignés</span>}
      </h2>
      {!editing && (
        <button type="button" className="quiet" disabled={!lastTrade} onClick={reuseContext}
          title={lastTrade ? 'Reprend les critères du dernier trade saisi, uniquement ceux qui sont encore vides' : "Aucun trade dans cette session pour l'instant"}>
          Reprendre le contexte du trade précédent
        </button>
      )}
      {reused !== null && <span className="reused muted small" role="status">{reused === 0 ? 'Rien à reprendre : les critères du trade précédent sont déjà renseignés ou vides.' : `${reused} critère${reused > 1 ? 's' : ''} repris ; ceux déjà renseignés n'ont pas changé.`}</span>}
    </div>
  )

  const draftNote = restoredAt !== null && (
    <p className="draft-note">
      {editing ? 'Modification reprise · notée' : 'Brouillon restauré · noté'} à {heure(restoredAt)}
      <button type="button" className="link" onClick={clearDraft}>{editing ? 'Revenir à la version enregistrée' : 'Effacer le brouillon'}</button>
    </p>
  )

  const resultBlock = journal ? (
    <div className="fld" data-field="result">
      <label htmlFor="result-r">Résultat (R)</label>
      <div className="result-row">
        {/* Le clavier décimal des téléphones n'a pas de signe moins : ce bouton l'ajoute, sans fermer le clavier. */}
        <button type="button" className="sign-btn" aria-label="Changer le signe : gain ou perte" onMouseDown={e => e.preventDefault()}
          onClick={() => set('result', (d.result ?? '').trim().startsWith('-') ? d.result.trim().slice(1) : '-' + (d.result ?? '').trim().replace(/^\+/, ''))}>+/−</button>
        <input id="result-r" inputMode="decimal" value={d.result ?? ''} placeholder="ex. 1,8" aria-invalid={invalid.has('result') || undefined} onChange={e => set('result', e.target.value)} />
      </div>
      <p className="result-read" role="status">
        {result === null ? null : Number.isNaN(result) ? <span className="neg">Un nombre, ex. 1,8 ou -1</span>
          : <b className={result > 0 ? 'pos' : result < 0 ? 'neg' : ''}>{result > 0 ? 'Gagnant' : result < 0 ? 'Perdant' : 'Break-even'} · {rf(result)}</b>}
      </p>
    </div>
  ) : <>
    <div className="two">
      <label data-field="r_target">R target *
        <input inputMode="decimal" value={d.r_target} placeholder="ex. 2" aria-invalid={invalid.has('r_target') || undefined} onChange={e => set('r_target', e.target.value)} />
      </label>
      <label data-field="r_max">R max observé
        <input inputMode="decimal" value={d.r_max} aria-invalid={invalid.has('r_max') || undefined} onChange={e => set('r_max', e.target.value)} />
      </label>
    </div>

    <Group key={'outcome' + round} label="Issue du trade *" fieldKey="outcome" invalid={invalid.has('outcome')}>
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
  </>

  const foot = <>
    {!journal && <div className="r-preview">
      <span>R obtenu <b className={preview && (rObtenu(preview) ?? 0) < 0 ? 'neg' : preview ? 'pos' : ''}>{rf(preview && rObtenu(preview))}</b></span>
      {d.outcome === 'BE' && <span>R sans BE <b className={preview && (rSansBe(preview) ?? 0) < 0 ? 'neg' : preview ? 'pos' : ''}>{rf(preview && rSansBe(preview))}</b></span>}
    </div>}

    {journal && missing.length === 0 && later.length > 0 && (
      <p className="blanks">
        <span className="blanks-lead">À compléter plus tard ({later.length}) :</span>{' '}
        <Named items={later} className="blank-link" onPick={focusField} />
      </p>
    )}

    {/* Quelques oublis : on les nomme. Beaucoup de vides : leur nombre suffit, les anneaux les montrent. */}
    {!journal && missing.length === 0 && optionalBlanks.length > 0 && (
      <p className="blanks">
        {optionalBlanks.length > SHOWN_BLANKS
          ? `${optionalBlanks.length} critères laissés vides`
          : <>
              <span className="blanks-lead">Laissé{optionalBlanks.length > 1 ? 's' : ''} vide{optionalBlanks.length > 1 ? 's' : ''} :</span>{' '}
              <Named items={optionalBlanks.map(f => ({ key: f.id, label: f.label }))} className="blank-link" onPick={focusField} />
            </>}
      </p>
    )}
    {missing.length > 0 && (
      <p className="error" role="alert">
        Pour enregistrer, il manque :{' '}
        <Named items={missing} className="err-link" onPick={focusField} />
      </p>
    )}
    {failure && <p className="error" role="alert">{failure}</p>}

    <button className="primary submit" disabled={busy}>
      {busy ? 'Enregistrement…' : editing ? `Enregistrer le n° ${editingNo} · ${dateFr(editing.trade_date).slice(0, 5)}` : `Ajouter à « ${sessionName} »`}
    </button>
    {editing && <button type="button" className="link cancel-edit" onClick={cancel}>{armed ? 'Abandonner les changements' : 'Annuler la modification'}</button>}
    {armed && <p className="warn cancel-warn" role="alert">Tes changements ne sont pas enregistrés. Appuie encore pour les abandonner.</p>}
    <details className="hint">
      <summary>Raccourcis clavier</summary>
      <p>
        <kbd>Ctrl</kbd> + <kbd>Entrée</kbd> {editing ? 'enregistre' : 'ajoute le trade'}{editing && <> · <kbd>Échap</kbd> annule</>}<br />
        Sur une pastille : flèches pour parcourir, lettre ou chiffre affiché pour cocher
        {fields.some(isMatrix) && <><br />Dans une grille : numéro de la ligne, puis de la colonne</>}
      </p>
    </details>
  </>

  return (
    <form ref={formRef} className={'saisie-body' + (compact ? ' compact' : '')} onSubmit={submit} noValidate
      onKeyDown={e => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit() }
        else if (e.key === 'Escape' && editing) { e.preventDefault(); cancel() }
      }}>
      {compact ? <>
        {/* Journal au téléphone : sens et résultat d'abord, les colonnes après l'enregistrement. */}
        <aside className="resultat" aria-label="Le trade">
          {draftNote}
          <div className="two">{dateFld}{timeFld}</div>
          {directionFld}
          {resultBlock}
          {linksFld}
          {commentFld}
          {foot}
        </aside>
        <details className="contexte fold" ref={more}>
          <summary>Colonnes{fields.length > 0 && <span className="muted"> · <span className="num">{fields.length - blanks.length} / {fields.length}</span> renseignées</span>}</summary>
          {contextHead}
          {criteria}
        </details>
      </> : <>
        <section className="contexte" aria-labelledby="ctx-title">
          {contextHead}
          {draftNote}
          <div className={'base-row' + (journal ? '' : ' with-contract')}>
            {dateFld}{timeFld}{contractFld}{directionFld}{linksFld}
          </div>
          {criteria}
        </section>

        <aside className="resultat" aria-labelledby="res-title">
          <h2 id="res-title" className="sec-title">Résultat</h2>
          {resultBlock}
          {commentFld}
          {foot}
        </aside>
      </>}
    </form>
  )
}

// Intitulé relié à son groupe de pastilles ou à son champ, pour les lecteurs d'écran.
function Group({ label, fieldKey, invalid, wide, weight, blank, todo, children }: {
  label: string
  fieldKey: string
  invalid?: boolean
  wide?: boolean
  weight?: number   // part de la rangée : un critère à douze pastilles s'élargit plus qu'un Oui / Non
  blank?: boolean   // critère sans réponse : anneau vide ; avec réponse : point cobalt
  todo?: boolean    // Journal : critère « à remplir » encore vide, signalé en ocre
  children: ReactNode | ((labelId: string) => ReactNode)
}) {
  const id = useId()
  return (
    <div className={'fld' + (wide ? ' wide' : '') + (invalid ? ' invalid' : '') + (blank === undefined ? '' : blank ? ' blank' : ' answered') + (todo && blank ? ' todo' : '')} role="group" aria-labelledby={id} data-field={fieldKey} style={weight && !wide ? { flexGrow: weight } : undefined}>
      <span id={id}>
        {blank !== undefined && <span className="fld-mark" aria-hidden="true" />}
        {label}
        {blank && !invalid && <span className="sr-only"> (vide)</span>}
        {todo && blank && !invalid && <span className="fld-todo">à remplir</span>}
        {invalid && <span className="fld-flag"> · à compléter</span>}
      </span>
      {typeof children === 'function' ? children(id) : children}
    </div>
  )
}
