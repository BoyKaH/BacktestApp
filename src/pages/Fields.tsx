import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { copyFieldsFrom, createField, deleteField, listAllCustom, listAllFields, listFields, loadTemplate, renameOptionsInTrades, rewriteCount, rewriteTrades, updateField } from '../lib/api'
import { DownIcon, GripIcon, LeftIcon, RightIcon, UpIcon, XIcon } from '../components/Icons'
import { PageHead } from '../components/PageHead'
import { useConfirm } from '../components/Confirm'
import { short, toneOf } from '../components/ValueInput'
import { explain } from '../lib/errors'
import { cell, colOf, gridOptions, inGrid, isGrouped, NOT_A_TYPE, parseGrid, plain, rowOf, SEP, TAG_SEP, type Grid } from '../lib/grid'
import { nTrades } from '../lib/format'
import { addList, allLists, copyLinks, deleteList, linkable, linkedTo, listLabel, renameList, reloadLists, setTag, saveList, setLink, sortByList, tagsOf, usedIn, useLists, useListsStatus, useTimeframes, type LinkKey, type ListDef, type ListKey, type Store } from '../lib/lists'
import { useMode, getMode } from '../lib/mode'
import { scrollBehavior } from '../lib/motion'
import { FIELD_TYPE_LABELS, type CustomValue, type Field, type FieldType } from '../lib/types'

const hasOptions = (t: FieldType) => t === 'select' || t === 'multiselect'

export function FieldsPage() {
  const [fields, setFields] = useState<Field[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [confirm, confirmBox] = useConfirm()
  // Liste survolée dans le panneau : ses colonnes s'éclairent dans la liste de gauche.
  const [hlList, setHlList] = useState<ListKey | null>(null)
  const lists = useLists()
  const listsStatus = useListsStatus()
  // Colonnes des deux carnets : les listes sont communes, leurs avertissements aussi.
  const [everywhere, setEverywhere] = useState<Field[]>([])
  const seenRewrites = useRef<number | null>(null)
  const journal = useMode() === 'journal'
  // Valeurs saisies dans tous les trades : de quoi dire, avant de retirer ou de convertir, combien de trades sont touchés.
  const [customs, setCustoms] = useState<Custom[] | null>(null)
  const [failure, setFailure] = useState<{ msg: string; retry: () => void } | null>(null)
  const [pending, setPending] = useState(0)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const queue = useRef<Promise<void>>(Promise.resolve())
  const inFlight = useRef(0)

  const reload = useCallback(async () => {
    // Les trades ne sont relus qu'à l'ouverture et après une réécriture.
    const v = rewriteCount()
    const [f, all, c] = await Promise.all([listFields(), listAllFields(), seenRewrites.current === v ? null : listAllCustom()])
    setFields(f)
    setEverywhere(all)
    if (c) { setCustoms(c); seenRewrites.current = v }
    setLoading(false)
  }, [])
  useEffect(() => { reload().catch(e => setError(explain('charger les colonnes', e))) }, [reload])
  const usage = useMemo(() => countUsage(customs), [customs])

  // Toutes les écritures passent par une file : la suivante part quand la précédente a fini,
  // l'écran change tout de suite (optimistic), et la relecture n'a lieu qu'une fois la file vide.
  const run: Run = (fn, opts = {}) => {
    setFailure(null)
    const opt = opts.optimistic
    if (opt) setFields(prev => prev.map(f => (f.id === opt.id ? { ...f, ...opt.patch } : f)))
    inFlight.current++
    setPending(inFlight.current)
    const p = queue.current.then(async () => {
      try {
        await fn()
        setSavedAt(Date.now())
      } catch (e) {
        setFailure({ msg: explain(opts.what ?? 'enregistrer ce changement', e), retry: () => { void run(fn, opts) } })
      } finally {
        inFlight.current--
        setPending(inFlight.current)
        if (inFlight.current === 0) await reload().catch(e => setError(explain('recharger les colonnes', e)))
      }
    })
    queue.current = p
    return p
  }

  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)

  // Réordonne : déplace la colonne `id` à l'index `to`, puis renumérote.
  async function reorder(id: string, to: number) {
    const from = fields.findIndex(f => f.id === id)
    if (from < 0 || to < 0 || to >= fields.length || from === to) return
    const next = [...fields]
    const [it] = next.splice(from, 1)
    next.splice(to, 0, it)
    setFields(next.map((f, i) => ({ ...f, position: i })))
    await run(() => Promise.all(next.map((f, i) => (f.position !== i ? updateField(f.id, { position: i }) : null))), { what: 'réordonner les colonnes' })
  }

  const nextPosition = fields.reduce((m, f) => Math.max(m, f.position), -1) + 1
  const otherBook = (f: Field) => (f as Field & { mode?: string }).mode !== getMode()
  const allFields = [...fields, ...everywhere.filter(otherBook)]

  return (
    <div className="page fields-page">
      <PageHead title="Colonnes" figure={loading ? '…' : fields.length}
        note={loading ? 'Chargement…' : `colonne${fields.length > 1 ? 's' : ''} · ${fields.filter(f => f.active).length} dans le formulaire, dans cet ordre`}>
        <p className="save-status" role="status">{pending > 0 ? 'Enregistrement…' : savedAt ? `Enregistré à ${heure(savedAt)}` : ''}</p>
      </PageHead>
      <details className="muted lede">
        <summary>Champs de base et règles</summary>
        <p>
          Ces colonnes forment le formulaire de saisie et les colonnes du tableau. {journal
            ? 'Les champs de base (date, heure, sens, liens TradingView, résultat, commentaire) sont toujours présents. Seuls la date, l’heure et le sens sont nécessaires pour enregistrer ; une colonne « à remplir » restée vide marque le trade à compléter.'
            : 'Les champs de base (date, heure, sens, liens TradingView, R target, issue, issue sans BE, R max, commentaire) sont toujours présents, car ils servent aux stats.'}
        </p>
      </details>
      <button type="button" className="link to-lists" onClick={() => {
        const h = document.getElementById('shared-lists-title')
        h?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
        h?.focus({ preventScroll: true })
      }}>Aller aux listes communes</button>
      {error && <p className="error" role="alert">{error}</p>}
      {failure && <p className="error" role="alert">{failure.msg} <button className="link" onClick={failure.retry}>Réessayer</button></p>}

      {!loading && fields.length === 0 && (
        <div className="card empty">
          <p>Aucune colonne personnalisée{journal ? ' dans le journal' : ''}.</p>
          {journal && <button className="primary" onClick={() => run(async () => { await copyLinks(await copyFieldsFrom('backtest', 0)) }, { what: 'copier les colonnes du backtest' })}>Reprendre les colonnes du backtest</button>}
          <button className={journal ? '' : 'primary'} onClick={() => run(() => loadTemplate(0), { what: 'charger le modèle ICT' })}>Charger le modèle de colonnes ICT</button>
          <span className="muted small"> ou crée tes colonnes une par une ci-dessous.</span>
        </div>
      )}

      <div className="fields-layout">
      <div className="list fields-list">
        {fields.map((f, i) => (
          <div key={f.id} className={'card field' + (f.active ? '' : ' archived') + (hlList && listsOf(f, lists).includes(hlList) ? ' linked-hl' : '') + (overId === f.id && dragId !== f.id ? ' drop-target' : '') + (dragId === f.id ? ' dragging' : '')}
            onDragOver={e => { if (dragId) { e.preventDefault(); setOverId(f.id) } }}
            onDrop={e => { e.preventDefault(); if (dragId) reorder(dragId, i); setDragId(null); setOverId(null) }}>
            <div className="field-head">
              <span className="handle" draggable title="Glisser pour réordonner" aria-hidden="true"
                onDragStart={e => { setDragId(f.id); e.dataTransfer.effectAllowed = 'move' }}
                onDragEnd={() => { setDragId(null); setOverId(null) }}><GripIcon /></span>
              <span className="field-no num" aria-hidden="true">{i + 1}</span>
              <div className="order">
                <button className="icon" disabled={i === 0} onClick={() => reorder(f.id, i - 1)} title="Monter" aria-label={`Monter la colonne ${f.label}`}><UpIcon /></button>
                <button className="icon" disabled={i === fields.length - 1} onClick={() => reorder(f.id, i + 1)} title="Descendre" aria-label={`Descendre la colonne ${f.label}`}><DownIcon /></button>
              </div>
              <button className="field-title" aria-expanded={openId === f.id} onClick={() => setOpenId(openId === f.id ? null : f.id)}
                title={openId === f.id ? 'Fermer' : 'Modifier la colonne'}>
                <span className="item-title">{f.label}</span>
                <span className="badge">{FIELD_TYPE_LABELS[f.type]}</span>
                {hasOptions(f.type) && <span className="muted small">{f.options.length} valeur{f.options.length > 1 ? 's' : ''}</span>}
                {listsOf(f, lists).map(k => <span key={k} className="badge list-badge" title={lists.tags[f.id] === k && lists.links[f.id] !== k ? `Liste « ${listLabel(lists, k)} » ajoutée en plus sur chaque valeur` : `Valeurs reliées à la liste commune « ${listLabel(lists, k)} »`}>{listLabel(lists, k)}</span>)}
                {f.required && <span className="badge req-badge">{getMode() === 'journal' ? 'à remplir' : 'obligatoire'}</span>}
                {!f.active && <span className="badge be-badge">masquée</span>}
                <span className={'chev' + (openId === f.id ? ' open' : '')} aria-hidden="true"><DownIcon /></span>
              </button>
              <div className="actions">
                <button onClick={() => run(() => updateField(f.id, { active: !f.active }), { what: `${f.active ? 'masquer' : 'afficher'} « ${f.label} »`, optimistic: { id: f.id, patch: { active: !f.active } } })}>{f.active ? 'Masquer' : 'Afficher'}</button>
              </div>
            </div>
            {openId === f.id && <FieldEditor field={f} fields={fields} run={run} customs={customs} usage={usage?.get(f.id)}
              onDelete={() => {
                const n = usage?.get(f.id)?.filled ?? 0
                confirm(`Supprimer la colonne « ${f.label} » ?${n ? ` ${nTrades(n)} y ${n > 1 ? 'ont' : 'a'} une valeur : elle ne sera plus visible nulle part.` : ''} Pour la retirer du formulaire en gardant l'historique, utilise plutôt « Masquer ».`,
                  'Supprimer la colonne', () => run(() => deleteField(f.id), { what: `supprimer la colonne « ${f.label} »` }))
              }} />}
            {openId === f.id && confirmBox}
          </div>
        ))}
      </div>


      <aside className="shared-lists" aria-labelledby="shared-lists-title">
        <h2 id="shared-lists-title" className="sec-title" tabIndex={-1}>Listes communes</h2>
        <p className="muted small lede">Communes au Backtest et au Journal. Un renommage ici suit dans les colonnes reliées et dans les trades déjà saisis.</p>
        {listsStatus === 'error' && <p className="error" role="alert">Impossible de charger tes listes communes. Vérifie ta connexion internet, puis <button type="button" className="link" onClick={() => void reloadLists()}>réessaie</button>.</p>}
        {listsStatus === 'loading' && <p className="muted small">Chargement des listes…</p>}
        {listsStatus === 'ready' && <>
          <div className="list">
            {allLists(lists).map(l => <SharedListCard key={l.key} list={l} fields={allFields} usage={customs} run={run} onHighlight={setHlList} />)}
          </div>
          <NewList run={run} />
        </>}
      </aside>

      <div className="fields-new">
        <NewField position={nextPosition} run={run} onCreated={id => setOpenId(id)} />
      </div>
      </div>
    </div>
  )
}

/** Création d'une liste commune : un nom, puis on y ajoute les valeurs. */
function NewList({ run }: { run: Run }) {
  const s = useLists()
  const [label, setLabel] = useState('')
  const [err, setErr] = useState<string | null>(null)
  function submit(e: FormEvent) {
    e.preventDefault()
    const v = label.trim()
    if (!v) return
    if (allLists(s).some(l => l.label.toLowerCase() === v.toLowerCase())) { setErr(`Une liste « ${v} » existe déjà.`); return }
    setErr(null)
    setLabel('')
    run(() => addList(v), { what: `créer la liste « ${v} »` })
  }
  return (
    <form className="row-form new-list" onSubmit={submit}>
      <input className="grow" value={label} onChange={e => setLabel(e.target.value)} placeholder="Nom de la nouvelle liste" aria-label="Nom de la nouvelle liste commune" />
      <button type="submit" disabled={!label.trim()}>Créer la liste</button>
      {err && <span className="field-msg neg" role="alert">{err}</span>}
    </form>
  )
}

/** Listes communes dont dépend une colonne : Timeframes pour une grille, plus sa liste reliée. */
function listsOf(f: Field, s: Store): ListKey[] {
  if (!hasOptions(f.type)) return []
  const out: ListKey[] = []
  if (isGrouped(f.options)) out.push('timeframes')
  const link = s.links[f.id]
  if (link) out.push(link)
  const tag = s.tags[f.id]
  if (tag && tag !== link) out.push(tag)
  return out
}

/** Colonnes non reliées qui contiennent déjà plusieurs valeurs de la liste : candidates à relier. */
function linkCandidates(fields: Field[], s: Store, key: ListKey) {
  if (key === 'timeframes') return []
  const list = s.lists[key]
  return fields
    .filter(f => hasOptions(f.type) && !s.links[f.id])
    .map(f => {
      const vals = isGrouped(f.options) ? parseGrid(f.options).cols : f.options
      return { f, n: vals.filter(v => list.includes(v)).length }
    })
    .filter(c => c.n >= 3)
    .sort((a, b) => b.n - a.n)
    .slice(0, 3)
}

/** Nom d'une colonne ; celle de l'autre carnet le dit. */
function named(f: Field) {
  const mode = (f as Field & { mode?: string }).mode
  return mode && mode !== getMode() ? `${f.label} (${mode === 'journal' ? 'Journal' : 'Backtest'})` : f.label
}
const quoted = (fields: Field[]) => fields.map(f => `« ${named(f)} »`).join(', ')

/** Trades dont une des colonnes porte une de ces précisions. */
const tradesPrecised = (customs: Custom[] | null, fields: Field[], tags: string[]) =>
  (customs ?? []).filter(c => fields.some(f => strs(c[f.id]).some(v => tags.some(t => v.endsWith(TAG_SEP + t))))).length

function SharedListCard({ list, fields, usage, run, onHighlight }: { list: ListDef; fields: Field[]; usage: Custom[] | null; run: Run; onHighlight: (k: ListKey | null) => void }) {
  const s = useLists()
  const values = s.lists[list.key] ?? []
  const [open, setOpen] = useState(false)
  const linkedFields = linkedTo(fields, s, list.key)
  const precised = fields.filter(f => s.tags[f.id] === list.key && s.links[f.id] !== list.key && hasOptions(f.type))
  const users = [...new Set([...linkedFields, ...precised])]
  const candidates = users.length ? [] : linkCandidates(fields.filter(f => named(f) === f.label), s, list.key)

  const hadTag = tradesPrecised(usage, precised, values)

  const [confirm, confirmBox] = useConfirm()
  const onChange: OnValues = (next, _exclusive, renames = {}) => {
    const removed = values.filter(t => !next.includes(t) && !(t in renames))
    const save = () => run(() => saveList(list.key, next, renames, removed, values), { what: `enregistrer la liste « ${list.label} »` })
    const warnings = removed.flatMap(t => {
      const out: string[] = []
      const using = usedIn(fields, s, list.key, t)
      if (using.length) out.push(`Retirer « ${t} » de la liste ? Il ne sera plus proposé dans ${quoted(using)}. Les trades déjà saisis gardent leur valeur.`)
      const n = tradesPrecised(usage, precised, [t])
      if (n) out.push(`Retirer « ${t} » ? ${nTrades(n)} l'${n > 1 ? 'ont' : 'a'} comme précision sur ${quoted(precised)} : ${n > 1 ? 'ils la gardent' : 'il la garde'}, mais elle ne sera plus proposée.`)
      return out
    })
    if (warnings.length) confirm(warnings.join(' '), 'Retirer', save)
    else save()
  }

  return (
    <div className="card field shared-list" onMouseEnter={() => onHighlight(list.key)} onMouseLeave={() => onHighlight(null)}
      onFocus={() => onHighlight(list.key)} onBlur={() => onHighlight(null)}>
      <div className="field-head">
        <button className="field-title" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="item-title">{list.label}</span>
          <span className="muted small">{values.length} valeur{values.length > 1 ? 's' : ''}</span>
        </button>
        <div className="actions">
          <button onClick={() => setOpen(!open)} aria-label={`${open ? 'Fermer' : 'Modifier'} la liste ${list.label}`}>{open ? 'Fermer' : 'Modifier'}</button>
        </div>
      </div>
      {linkedFields.length > 0 && <p className="small shared-users"><span className="muted">{list.key === 'timeframes' ? 'Lignes de ' : 'Valeurs de '}</span>{linkedFields.map(named).join(', ')}</p>}
      {precised.length > 0 && <p className="small shared-users"><span className="muted">Précision de </span>{precised.map(named).join(', ')}</p>}
      {users.length === 0 && <p className="small shared-users"><span className="muted">Aucune colonne reliée.</span></p>}
      {candidates.length > 0 && (
        <div className="link-suggest">
          <span className="muted small">Contiennent déjà ces valeurs :</span>
          {candidates.map(({ f, n }) => (
            <button key={f.id} className="chip" onClick={() => run(() => setLink(f, list.key as LinkKey), { what: `relier « ${f.label} » à « ${list.label} »` })}
              title={`${n} valeurs de « ${list.label} » dans « ${f.label} ». Relier la colonne à la liste.`}>Relier « {f.label} »</button>
          ))}
        </div>
      )}
      {!open && <p className="muted small shared-preview">{values.join(' · ') || 'Liste vide'}</p>}
      {open && (
        <div className="field-editor">
          <div className="options">
            <div className="muted small">
              {list.hint}
              {list.key !== 'timeframes' && ' Pour l’utiliser : ouvre une colonne, puis choisis la liste dans « Colonnes », « Valeurs » ou « Sur chaque case ».'}
            </div>
            {list.custom && (
              <div className="row-form">
                <label className="grow">Nom
                  <OptionInput value={list.label} label="Nom de la liste" onRename={v => {
                    if (!v) return 'Un nom vide n\u2019est pas possible : l\u2019ancien nom est gardé.'
                    if (allLists(s).some(l => l.key !== list.key && l.label.toLowerCase() === v.toLowerCase())) return `Une liste « ${v} » existe déjà.`
                    if (v !== list.label) run(() => renameList(list.key, v), { what: `renommer la liste « ${list.label} »` })
                  }} />
                </label>
                <button className="danger" onClick={() => confirm(
                  `Supprimer la liste « ${list.label} » ?${linkedFields.length ? ` ${quoted(linkedFields)} ${linkedFields.length > 1 ? 'seront déliées et garderont leurs' : 'sera déliée et gardera ses'} valeurs actuelles.` : ''}${precised.length ? ` ${quoted(precised)} ${precised.length > 1 ? 'ne proposeront' : 'ne proposera'} plus de précision${hadTag ? ` (${nTrades(hadTag)} en ${hadTag > 1 ? 'ont une' : 'a une'})` : ''}.` : ''} Les trades ne changent pas.`,
                  'Supprimer la liste', () => run(() => deleteList(list.key), { what: `supprimer la liste « ${list.label} »` }))}>Supprimer la liste</button>
              </div>
            )}
            <OptionList values={values} exclusive={[]} multiple={false} onChange={onChange} addLabel="Ajouter une valeur"
              clean={v => (v.includes(SEP.trim()) ? '' : v)} />
            {confirmBox}
          </div>
        </div>
      )}
    </div>
  )
}

function NewField({ position, run, onCreated }: { position: number; run: Run; onCreated: (id: string) => void }) {
  const [label, setLabel] = useState('')
  const [type, setType] = useState<FieldType>('select')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!label.trim()) return
    await run(async () => {
      const f = await createField({ label: label.trim(), type, options: [], exclusive: [], required: false, active: true, position })
      onCreated(f.id)
      setLabel('')
    }, { what: 'créer la colonne' })
  }
  return (
    <form className="card row-form" onSubmit={submit}>
      <input aria-label="Nom de la nouvelle colonne" placeholder="Nouvelle colonne, ex. Killzone" value={label} onChange={e => setLabel(e.target.value)} />
      <select aria-label="Type de la nouvelle colonne" value={type} onChange={e => setType(e.target.value as FieldType)}>
        {(Object.keys(FIELD_TYPE_LABELS) as FieldType[]).map(t => <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>)}
      </select>
      <button className="primary" disabled={!label.trim()}>Ajouter la colonne</button>
    </form>
  )
}

type Custom = Record<string, CustomValue>
type RunOpts = { what?: string; optimistic?: { id: string; patch: Partial<Field> } }
type Run = (fn: () => Promise<unknown>, opts?: RunOpts) => Promise<void>
type Usage = { filled: number; byValue: Map<string, number> }

const heure = (t: number) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

/** Une valeur saisie, sous forme de liste de textes (case à cocher : Oui / Non). */
const strs = (v: CustomValue | undefined): string[] =>
  v === null || v === undefined || v === '' ? [] : Array.isArray(v) ? v : typeof v === 'boolean' ? [v ? 'Oui' : 'Non'] : [String(v)]

/** Par colonne : combien de trades ont une valeur, et combien utilisent chaque valeur. */
function countUsage(customs: Custom[] | null): Map<string, Usage> | null {
  if (!customs) return null
  const out = new Map<string, Usage>()
  for (const c of customs) for (const [k, v] of Object.entries(c)) {
    const vals = strs(v)
    if (!vals.length) continue
    let u = out.get(k)
    if (!u) { u = { filled: 0, byValue: new Map() }; out.set(k, u) }
    u.filled++
    // Une valeur avec un sens accolé (« H1 — FVG · Bullish ») compte aussi pour sa base.
    for (const x of new Set(vals.flatMap(x => { const i = x.lastIndexOf(TAG_SEP); return i > 0 ? [x, x.slice(0, i)] : [x] }))) u.byValue.set(x, (u.byValue.get(x) ?? 0) + 1)
  }
  return out
}

const used = (n: number) => `${nTrades(n)} l'utilise${n > 1 ? 'nt' : ''} et la garde${n > 1 ? 'nt' : ''}`

interface TypePlan { ok: boolean; text: string; convert?: (v: CustomValue) => CustomValue; options?: string[] }

/** Ce que devient chaque trade si la colonne change de type ; refusé quand une valeur serait perdue. */
function typePlan(field: Field, to: FieldType, customs: Custom[]): TypePlan {
  const filled = customs.map(c => strs(c[field.id])).filter(s => s.length)
  const n = filled.length
  const from = FIELD_TYPE_LABELS[field.type]
  const keepOptions = (vals: string[]) => [...new Set([...(hasOptions(field.type) ? field.options : []), ...vals])]
  const distinct = [...new Set(filled.flat())]
  if (!n) return { ok: true, text: `Aucun trade n'a encore de valeur dans « ${field.label} » : rien à convertir.`, options: hasOptions(to) ? keepOptions([]) : undefined }
  const them = `${nTrades(n)} ${n > 1 ? 'ont' : 'a'} une valeur`
  switch (to) {
    case 'text':
      return { ok: true, text: `${them} : elle devient du texte libre (« a, b » pour plusieurs choix). Rien n'est perdu, mais ce ne sont plus des choix à cocher.`, convert: v => strs(v).join(', ') }
    case 'select': {
      const multi = filled.filter(s => s.length > 1).length
      if (multi) return { ok: false, text: `Impossible : ${nTrades(multi)} ${multi > 1 ? 'ont' : 'a'} plusieurs valeurs cochées, et un choix unique n'en garde qu'une. Garde « ${from} », ou crée une autre colonne.` }
      return { ok: true, text: `${them} : elle est reprise telle quelle et devient un des choix proposés.`, convert: v => strs(v)[0], options: keepOptions(distinct) }
    }
    case 'multiselect':
      return { ok: true, text: `${them} : elle devient un choix parmi d'autres. Rien n'est perdu.`, convert: v => strs(v), options: keepOptions(distinct) }
    case 'number': {
      const bad = filled.filter(s => s.length !== 1 || !Number.isFinite(Number(s[0].replace(',', '.')))).length
      if (bad) return { ok: false, text: `Impossible : ${nTrades(bad)} ${bad > 1 ? 'ont' : 'a'} une valeur qui n'est pas un nombre. Garde « ${from} », ou crée une autre colonne.` }
      return { ok: true, text: `${them}, toujours un nombre : elle est reprise telle quelle.`, convert: v => Number(strs(v)[0].replace(',', '.')) }
    }
    case 'checkbox': {
      const bad = filled.filter(s => s.length !== 1 || !/^(oui|non)$/i.test(s[0])).length
      if (bad) return { ok: false, text: `Impossible : ${nTrades(bad)} ${bad > 1 ? 'ont' : 'a'} une valeur autre que Oui ou Non. Garde « ${from} », ou crée une autre colonne.` }
      return { ok: true, text: `${them}, Oui ou Non : elle devient la case cochée ou non.`, convert: v => /^oui$/i.test(strs(v)[0]) }
    }
  }
}
type OnValues = (values: string[], exclusive: string[], renames?: Record<string, string>) => void

function FieldEditor({ field, fields, run, customs, usage, onDelete }: {
  field: Field; fields: Field[]; run: Run; customs: Custom[] | null; usage: Usage | undefined; onDelete: () => void
}) {
  const [converting, setConverting] = useState(false)
  // Le type ne change qu'après confirmation : on montre d'abord ce que deviennent les trades.
  const [pendingType, setPendingType] = useState<FieldType | null>(null)
  const plan = pendingType && customs ? typePlan(field, pendingType, customs) : null
  const save = (patch: Partial<Omit<Field, 'id'>>, what: string) => run(() => updateField(field.id, patch), { what, optimistic: { id: field.id, patch } })
  const count = (v: string) => usage?.byValue.get(v) ?? 0

  function applyType() {
    if (!pendingType || !plan?.ok) return
    const to = pendingType, convert = plan.convert, options = plan.options
    setPendingType(null)
    run(async () => {
      if (convert) await rewriteTrades(c => {
        const v = c[field.id]
        if (!strs(v).length) return null
        const nv = convert(v as CustomValue)
        return JSON.stringify(nv) === JSON.stringify(v) ? null : { ...c, [field.id]: nv }
      })
      await updateField(field.id, { type: to, ...(options ? { options } : {}) })
    }, { what: `changer le type de « ${field.label} »` })
  }
  const [confirm, confirmBox] = useConfirm()
  const grouped = hasOptions(field.type) && isGrouped(field.options)
  const s = useLists()
  const link = s.links[field.id] ?? null
  const linked = link ? (s.lists[link] ?? []) : null
  const listsStatus = useListsStatus()
  const precision = s.tags[field.id] && s.tags[field.id] !== link ? s.tags[field.id] : ''
  const [confirmTag, tagBox] = useConfirm()
  function pickPrecision(v: string | null) {
    const apply = () => { void run(() => setTag(field, v), { what: `choisir la précision de « ${field.label} »` }) }
    const n = tradesPrecised(customs, [field], tagsOf(s, field.id))
    if (n) confirmTag(`${nTrades(n)} ${n > 1 ? 'ont' : 'a'} déjà une précision « ${listLabel(s, precision)} » sur « ${field.label} ». ${n > 1 ? 'Ils la gardent' : 'Il la garde'}, visible à la modification, mais elle ne sera plus proposée.`, 'Changer', apply)
    else apply()
  }

  const setValues: OnValues = (values, exclusive, renames) => {
    const patch = { options: values, exclusive: exclusive.filter(x => values.includes(x)) }
    return run(async () => {
      if (renames && Object.keys(renames).length) await renameOptionsInTrades(field.id, renames)
      await updateField(field.id, patch)
    }, { what: `enregistrer les valeurs de « ${field.label} »`, optimistic: { id: field.id, patch } })
  }

  return (
    <div className="field-editor">
      <div className="row-form">
        <label className="grow">Nom
          <OptionInput value={field.label} label="Nom de la colonne" onRename={v => {
            if (!v) return 'Un nom vide n\u2019est pas possible : l\u2019ancien nom est gardé.'
            if (fields.some(f => f.id !== field.id && f.label === v)) return `Une colonne « ${v} » existe déjà.`
            if (v !== field.label) save({ label: v }, 'renommer la colonne')
          }} />
        </label>
        <label>Type
          <select value={pendingType ?? field.type} onChange={e => { const t = e.target.value as FieldType; setPendingType(t === field.type ? null : t) }}>
            {(Object.keys(FIELD_TYPE_LABELS) as FieldType[]).map(t => <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>)}
          </select>
        </label>
        <label className="inline"><input type="checkbox" checked={field.required} onChange={e => save({ required: e.target.checked }, `rendre « ${field.label} » ${e.target.checked ? 'obligatoire' : 'facultative'}`)} /> {getMode() === 'journal' ? 'À remplir' : 'Obligatoire'}</label>
      </div>
      {hasOptions(field.type) && (
        <div className="row-form list-axes" role="group" aria-label="Listes communes utilisées par la colonne">
          {grouped && <div className="axis-fixed"><span>Lignes</span><b>Timeframes</b></div>}
          <label>{grouped ? 'Colonnes' : 'Valeurs'}
            <select disabled={listsStatus !== 'ready'} value={link ?? ''} onChange={e => { const v = (e.target.value || null) as LinkKey | null; run(() => setLink(field, v), { what: `relier « ${field.label} » à une liste commune` }) }}>
              <option value="">Aucune liste (valeurs propres)</option>
              {linkable(s).filter(l => l.key !== precision).map(l => <option key={l.key} value={l.key}>{l.label}</option>)}
            </select>
          </label>
          <label>{grouped ? 'Sur chaque case' : 'Sur chaque valeur'}
            <select disabled={listsStatus !== 'ready'} value={precision} onChange={e => pickPrecision(e.target.value || null)}>
              <option value="">Aucune précision</option>
              {linkable(s).filter(l => l.key !== link).map(l => <option key={l.key} value={l.key}>{l.label}</option>)}
            </select>
          </label>
        </div>
      )}
      {tagBox}
      {hasOptions(field.type) && <EntryPreview field={field} tags={tagsOf(s, field.id)} />}
      {listsStatus === 'error' && hasOptions(field.type) && <p className="error" role="alert">Listes communes non chargées : <button type="button" className="link" onClick={() => void reloadLists()}>réessaie</button> avant de les choisir.</p>}

      {pendingType && (
        <div className="warn type-confirm" role="group" aria-label="Changement de type">
          <p><b>Passer « {field.label} » de {FIELD_TYPE_LABELS[field.type]} à {FIELD_TYPE_LABELS[pendingType]} ?</b>{' '}
            {plan ? plan.text : 'Lecture des trades…'}</p>
          <div className="row-form">
            <button className="primary" disabled={!plan?.ok} onClick={applyType}>Changer le type</button>
            <button onClick={() => setPendingType(null)}>Annuler</button>
          </div>
        </div>
      )}

      {grouped && <GridEditor field={field} run={run} linked={linked} linkLabel={link ? listLabel(s, link) : undefined} customs={customs} count={count} />}

      {hasOptions(field.type) && !grouped && !converting && (
        <div className="options">
          <div className="options-head">
            <span className="muted small">
              {linked ? `Valeurs de la liste « ${listLabel(s, link!)} » : toutes sont proposées, décoche celles que tu ne veux pas ici` : 'Valeurs possibles'}
              {!linked && field.type === 'multiselect' && ' · « exclusive » = ne peut pas être combinée avec une autre (ex. Aucune)'}
            </span>
            <button className="link small" onClick={() => setConverting(true)}>Organiser par timeframe…</button>
          </div>
          {linked ? (
            <>
              <div className="chips">
                {linked.map(v => {
                  const on = field.options.includes(v)
                  return <button type="button" key={v} className={'chip' + (on ? ' on' : '')} aria-pressed={on}
                    onClick={() => {
                      const n = on ? count(v) : 0
                      const apply = () => setValues(on ? field.options.filter(x => x !== v) : sortByList([...field.options, v], linked), field.exclusive)
                      if (n) confirm(`Ne plus proposer « ${v} » dans « ${field.label} » ? ${used(n)}.`, 'Ne plus proposer', apply)
                      else apply()
                    }}>{v}</button>
                })}
              </div>
              {confirmBox}
              <div className="muted small grid-rest-head">Valeurs hors liste{field.type === 'multiselect' && ' · « exclusive » = ne peut pas être combinée avec une autre (ex. Aucune)'}</div>
              <OptionList values={field.options.filter(v => !linked.includes(v))} exclusive={field.exclusive} multiple={field.type === 'multiselect'} count={count}
                onChange={(rest, exclusive, renames) => setValues([...field.options.filter(v => linked.includes(v)), ...rest], exclusive, renames)} />
            </>
          ) : (
            <OptionList values={field.options} exclusive={field.exclusive} multiple={field.type === 'multiselect'} count={count} onChange={setValues} />
          )}
        </div>
      )}

      {hasOptions(field.type) && !grouped && converting && (
        <GridConvert field={field} fields={fields} run={run} onCancel={() => setConverting(false)} />
      )}

      <div className="editor-foot">
        <button className="danger" onClick={onDelete}>Supprimer la colonne</button>
      </div>
    </div>
  )
}

/** Ce que donnent les réglages à la saisie : deux lignes, quatre valeurs, la première cochée avec sa précision. */
function EntryPreview({ field, tags }: { field: Field; tags: string[] }) {
  const g = isGrouped(field.options) ? parseGrid(field.options) : null
  const rows = g ? g.rows.slice(0, 2) : ['']
  const values = (row: string) => g ? g.cols.filter(c => g.cells.has(cell(row, c))) : field.options
  if (!rows.some(r => values(r).length)) return null
  return (
    <div className="entry-preview" aria-hidden="true">
      <span className="muted small">Aperçu à la saisie</span>
      {rows.map((r, i) => (
        <div key={r} className="entry-preview-row">
          {g && <span className="chip-row-label">{r}</span>}
          {values(r).slice(0, 4).map((v, j) => {
            const on = i === 0 && j === 0
            return <span key={v} className={'chip' + (on ? ' on' + toneOf(tags[0]) : '')}>{v}{on && tags[0] && <span className="chip-tag">{short(tags[0], tags)}</span>}</span>
          })}
          {values(r).length > 4 && <span className="muted small">…</span>}
        </div>
      ))}
    </div>
  )
}

// Liste de valeurs : renommer (les trades suivent), réordonner, retirer, ajouter, marquer « exclusive ».
function OptionList({ values, exclusive, multiple, onChange, clean = v => v, addLabel = 'Ajouter une valeur', count }: {
  values: string[]; exclusive: string[]; multiple: boolean; onChange: OnValues; clean?: (v: string) => string; addLabel?: string
  /** Trades qui utilisent une valeur : au-delà de zéro, le retrait demande confirmation. */
  count?: (v: string) => number
}) {
  const [newOption, setNewOption] = useState('')
  const [refused, setRefused] = useState<string | null>(null)
  const [confirm, confirmBox] = useConfirm()
  function move(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= values.length) return
    const o = [...values]
    ;[o[i], o[j]] = [o[j], o[i]]
    onChange(o, exclusive)
  }
  return (
    <>
      {values.map((o, i) => (
        <div key={o + i} className="option-row">
          <button className="icon" disabled={i === 0} onClick={() => move(i, -1)} title="Monter" aria-label={`Monter la valeur ${o}`}><UpIcon /></button>
          <button className="icon" disabled={i === values.length - 1} onClick={() => move(i, 1)} title="Descendre" aria-label={`Descendre la valeur ${o}`}><DownIcon /></button>
          <OptionInput value={o} label={`Valeur ${i + 1}`} onRename={raw => {
            const v = clean(raw)
            if (!v) return raw ? `« ${raw} » n'est pas un nom possible ici (le tiret « — » est réservé aux grilles).` : 'Un nom vide n\u2019est pas possible : pour l\u2019enlever, utilise la croix.'
            if (v === o) return
            if (values.includes(v)) return `« ${v} » existe déjà.`
            onChange(values.map(x => x === o ? v : x), exclusive.map(x => x === o ? v : x), { [o]: v })
          }} />
          {multiple && (
            <label className="inline small"><input type="checkbox" checked={exclusive.includes(o)}
              onChange={e => onChange(values, e.target.checked ? [...exclusive, o] : exclusive.filter(x => x !== o))} /> exclusive</label>
          )}
          <button className="icon danger" title="Retirer" aria-label={`Retirer la valeur ${o}`} onClick={() => {
            const n = count?.(o) ?? 0
            const drop = () => onChange(values.filter(x => x !== o), exclusive)
            if (n) confirm(`Retirer « ${o} » ? Elle ne sera plus proposée à la saisie. ${used(n)}.`, 'Retirer', drop)
            else drop()
          }}><XIcon /></button>
        </div>
      ))}
      {confirmBox}
      <form className="option-row" onSubmit={e => {
        e.preventDefault()
        const v = clean(newOption.trim())
        if (!v) return setRefused('Ce nom n\u2019est pas possible ici (le tiret « — » est réservé aux grilles).')
        if (values.includes(v)) return setRefused(`« ${v} » est déjà dans la liste.`)
        onChange([...values, v], exclusive)
        setNewOption('')
        setRefused(null)
      }}>
        <input aria-label={addLabel} placeholder={addLabel} value={newOption} onChange={e => { setNewOption(e.target.value); setRefused(null) }} />
        <button disabled={!newOption.trim()}>Ajouter</button>
      </form>
      {refused && <p className="field-msg neg" role="alert">{refused}</p>}
    </>
  )
}

function OptionInput({ value, label, onRename, className = 'grow' }: {
  value: string; label: string; className?: string
  /** Renvoie la raison du refus, ou rien si le nom est pris. */
  onRename: (v: string) => string | void
}) {
  const [v, setV] = useState(value)
  const [refused, setRefused] = useState<string | null>(null)
  useEffect(() => setV(value), [value])
  return (
    <span className={'name-field ' + className}>
      <input className={className} aria-label={label} aria-invalid={refused ? true : undefined} value={v}
        onChange={e => { setV(e.target.value); setRefused(null) }}
        onBlur={() => { const why = onRename(v.trim()); if (why) { setRefused(why); setV(value) } }}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLInputElement).blur() } }} />
      {refused && <span className="field-msg neg" role="alert">{refused}</span>}
    </span>
  )
}

// Grille timeframe × type : les lignes viennent de la liste commune des timeframes (dans son ordre),
// les colonnes (types) se renomment ici (les trades suivent), chaque case se coche ou non.
function GridEditor({ field, run, linked, linkLabel, customs, count }: {
  field: Field; run: Run; linked: string[] | null; linkLabel?: string; customs: Custom[] | null; count: (v: string) => number
}) {
  const timeframes = useTimeframes()
  const parsed = parseGrid(field.options)
  // L'ordre des types se déduit des cases cochées : décocher la première case d'un type le ferait sauter
  // plus loin. On garde donc l'ordre vu à l'écran tant que l'éditeur est ouvert.
  const colOrder = useRef<string[]>(parsed.cols)
  const stableCols = sortByList(parsed.cols, colOrder.current)
  colOrder.current = stableCols
  const g = { ...parsed, rows: sortByList(parsed.rows, timeframes), cols: linked ? sortByList(parsed.cols, linked) : stableCols }
  const [newCol, setNewCol] = useState('')
  const addable = timeframes.filter(t => !g.rows.includes(t))
  const addableCols = linked ? linked.filter(c => !g.cols.includes(c)) : []

  // La case change à l'écran tout de suite ; l'écriture suit dans la file.
  function commit(next: Grid, exclusive = field.exclusive, renames: Record<string, string> = {}) {
    if (!linked) colOrder.current = next.cols // déplacer, renommer, ajouter : le nouvel ordre devient la référence
    const options = gridOptions({ ...next, rows: sortByList(next.rows, timeframes), cols: linked ? sortByList(next.cols, linked) : next.cols })
    const patch = { options, exclusive: exclusive.filter(x => options.includes(x)) }
    return run(async () => {
      if (Object.keys(renames).length) await renameOptionsInTrades(field.id, renames)
      await updateField(field.id, patch)
    }, { what: `enregistrer la grille de « ${field.label} »`, optimistic: { id: field.id, patch } })
  }
  // Trades dont au moins une case cochée vérifie `pred`.
  const tradesWith = (pred: (v: string) => boolean) => (customs ?? []).filter(c => strs(c[field.id]).some(v => inGrid(v) && pred(v))).length
  const swap = (list: string[], i: number, j: number) => { const o = [...list]; [o[i], o[j]] = [o[j], o[i]]; return o }
  const okName = (v: string, list: string[]) => !!v && !v.includes(SEP.trim()) && !list.includes(v)
  const [confirm, confirmBox] = useConfirm()
  const whyNot = (v: string, list: string[]) => !v ? 'Un nom vide n\u2019est pas possible.' : list.includes(v) ? `« ${v} » existe déjà.` : 'Le tiret « — » est réservé aux grilles.'

  function renameCol(c0: string, v: string) {
    if (v === c0) return
    if (!okName(v, g.cols)) return whyNot(v, g.cols)
    const renames: Record<string, string> = {}
    const cells = new Set<string>()
    for (const c of g.cells) if (colOf(c) === c0) { renames[c] = cell(rowOf(c), v); cells.add(renames[c]) } else cells.add(c)
    commit({ ...g, cols: g.cols.map(x => x === c0 ? v : x), cells }, field.exclusive, renames)
  }
  function toggle(r: string, c: string) {
    const cells = new Set(g.cells)
    const on = cells.has(cell(r, c))
    const n = on ? count(cell(r, c)) : 0
    if (on) cells.delete(cell(r, c)); else cells.add(cell(r, c))
    // La grille se déduit des valeurs : une ligne dont on décoche la dernière case disparaît, on garde donc au moins une case.
    if (!cells.size) return
    if (n) confirm(`Ne plus proposer « ${cell(r, c)} » ? ${used(n)}.`, 'Ne plus proposer', () => commit({ ...g, cells }))
    else commit({ ...g, cells })
  }
  function addRow(v: string) {
    if (!v || g.rows.includes(v)) return
    commit({ ...g, rows: [...g.rows, v], cells: new Set([...g.cells, ...g.cols.map(c => cell(v, c))]) })
  }
  function addCol(e?: FormEvent, picked?: string) {
    e?.preventDefault()
    const v = (picked ?? newCol).trim()
    if (!okName(v, g.cols)) return
    commit({ ...g, cols: [...g.cols, v], cells: new Set([...g.cells, ...g.rows.map(r => cell(r, v))]) })
    setNewCol('')
  }
  function confirmDrop(what: string, cells: number, n: number, drop: () => void) {
    confirm(`Retirer ${what} de « ${field.label} » ? ${cells} case${cells > 1 ? 's' : ''} ne ser${cells > 1 ? 'ont' : 'a'} plus proposée${cells > 1 ? 's' : ''} à la saisie.${n ? ` ${nTrades(n)} en utilise${n > 1 ? 'nt' : ''} et les garde${n > 1 ? 'nt' : ''}.` : ''}`, 'Retirer', drop)
  }
  function dropRow(r: string) {
    confirmDrop(`le timeframe « ${r} »`, [...g.cells].filter(c => rowOf(c) === r).length, tradesWith(v => rowOf(v) === r),
      () => commit({ ...g, rows: g.rows.filter(x => x !== r), cells: new Set([...g.cells].filter(c => rowOf(c) !== r)) }))
  }
  function dropCol(c0: string) {
    confirmDrop(`le type « ${c0} »`, [...g.cells].filter(c => colOf(c) === c0).length, tradesWith(v => colOf(v) === c0),
      () => commit({ ...g, cols: g.cols.filter(x => x !== c0), cells: new Set([...g.cells].filter(c => colOf(c) !== c0)) }))
  }

  return (
    <div className="options">
      <div className="muted small">Par timeframe · une ligne par timeframe (liste commune « Timeframes »), une colonne par type{linkLabel ? ` (liste « ${linkLabel} »)` : ''}. Décoche une case pour ne pas la proposer à la saisie.</div>
      <div className="grid-edit-wrap">
        <table className="grid-edit">
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Timeframe</span></th>
              {g.cols.map((c, j) => (
                <th key={c} scope="col">
                  {linked ? <span className="grid-col-name">{c}{!linked.includes(c) && <span className="badge be-badge" title="Pas dans la liste commune">hors liste</span>}</span>
                    : <OptionInput className="grid-name" value={c} label={`Type ${c}`} onRename={v => renameCol(c, v)} />}
                  <span className="grid-tools">
                    {!linked && <><button className="icon" disabled={j === 0} onClick={() => commit({ ...g, cols: swap(g.cols, j, j - 1) })} title="Vers la gauche" aria-label={`Déplacer ${c} vers la gauche`}><LeftIcon /></button>
                    <button className="icon" disabled={j === g.cols.length - 1} onClick={() => commit({ ...g, cols: swap(g.cols, j, j + 1) })} title="Vers la droite" aria-label={`Déplacer ${c} vers la droite`}><RightIcon /></button></>}
                    <button className="icon danger" disabled={g.cols.length < 2} onClick={() => dropCol(c)} title="Retirer" aria-label={`Retirer le type ${c}`}><XIcon /></button>
                  </span>
                </th>
              ))}
              <th scope="col">
                {linked ? (addableCols.length > 0 && (
                  <select className="grid-name" aria-label="Ajouter un type" value="" onChange={e => addCol(undefined, e.target.value)}>
                    <option value="">+ type</option>
                    {addableCols.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                )) : <form onSubmit={addCol}><input className="grid-name" aria-label="Nouveau type" placeholder="+ type" value={newCol} onChange={e => setNewCol(e.target.value)} /></form>}
              </th>
            </tr>
          </thead>
          <tbody>
            {g.rows.map(r => (
              <tr key={r}>
                <th scope="row">
                  <span className="grid-row-name">{r}</span>
                  {!timeframes.includes(r) && <span className="badge be-badge" title="Ce timeframe n'est pas dans la liste commune : ajoute-le dans Listes communes ou retire cette ligne.">hors liste</span>}
                  <button className="icon danger" disabled={g.rows.length < 2} onClick={() => dropRow(r)} title="Retirer de cette grille" aria-label={`Retirer le timeframe ${r} de cette grille`}><XIcon /></button>
                </th>
                {g.cols.map(c => (
                  <td key={c}>
                    <label className="cell-hit"><input type="checkbox" checked={g.cells.has(cell(r, c))} onChange={() => toggle(r, c)} aria-label={cell(r, c)} /></label>
                  </td>
                ))}
                <td />
              </tr>
            ))}
            {addable.length > 0 && (
              <tr>
                <th scope="row">
                  <select className="grid-name" aria-label="Ajouter un timeframe" value="" onChange={e => addRow(e.target.value)}>
                    <option value="">+ timeframe</option>
                    {addable.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </th>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {confirmBox}
      <div className="muted small grid-rest-head">Valeurs hors grille{field.type === 'multiselect' && ' · « exclusive » = ne peut pas être combinée avec une autre'}</div>
      <OptionList values={g.rest} exclusive={field.exclusive} multiple={field.type === 'multiselect'} clean={plain} count={count}
        onChange={(rest, exclusive, renames) => commit({ ...g, rest }, exclusive, renames)} />
    </div>
  )
}

const NOT_A_TF = /^(n\/?a|aucun|aucune|autre|-)$/i

// Choisit une colonne « Timeframe du … » qui va avec celle-ci (ex. POI HTF ↔ Timeframe du POI principal).
function guessSource(field: Field, candidates: Field[]) {
  const words = field.label.toLowerCase().split(/[^a-z0-9à-ÿ]+/).filter(w => w.length >= 3)
  return candidates.find(f => /timeframe|\btf\b|unité/i.test(f.label) && words.some(w => f.label.toLowerCase().includes(w)))?.id ?? ''
}

// Passage d'une liste simple à une grille par timeframe, en reprenant au besoin le timeframe
// déjà saisi dans une autre colonne (les trades existants sont convertis).
function GridConvert({ field, fields, run, onCancel }: { field: Field; fields: Field[]; run: Run; onCancel: () => void }) {
  const timeframes = useTimeframes()
  const candidates = fields.filter(f => f.id !== field.id && f.type === 'select' && f.options.length > 0)
  const [source, setSource] = useState(() => guessSource(field, candidates))
  const src = candidates.find(f => f.id === source)
  // Par défaut : les timeframes de la colonne source qui sont dans la liste commune, sinon toute la liste.
  const fromSource = (s?: Field) => (s ? timeframes.filter(t => s.options.includes(t)) : [])
  const [rows, setRows] = useState<string[]>(() => {
    const picked = fromSource(candidates.find(f => f.id === source))
    return picked.length ? picked : timeframes
  })
  const [types, setTypes] = useState<string[]>(() => field.options.filter(o => !field.exclusive.includes(o) && !NOT_A_TYPE.test(o)))
  const [hideSource, setHideSource] = useState(true)
  const [customs, setCustoms] = useState<Record<string, CustomValue>[] | null>(null)

  useEffect(() => { listAllCustom().then(setCustoms).catch(() => setCustoms([])) }, [])
  const [confirm, confirmBox] = useConfirm()

  function pickSource(id: string) {
    setSource(id)
    const picked = fromSource(candidates.find(f => f.id === id))
    if (picked.length) setRows(picked)
  }
  const orderedRows = timeframes.filter(t => rows.includes(t))
  const unknownInSource = src ? src.options.filter(o => !timeframes.includes(o) && !NOT_A_TF.test(o)) : []
  const tfOf = (c: Record<string, CustomValue>) => {
    const v = source ? c[source] : null
    return typeof v === 'string' && orderedRows.includes(v) ? v : null
  }
  const done = (v: string) => inGrid(v) && orderedRows.includes(rowOf(v)) && types.includes(colOf(v))
  const convert = (v: string, tf: string | null) => types.includes(v) ? (tf ? cell(tf, v) : v) : done(v) ? v : plain(v)

  // Aperçu : combien de trades changent, combien ont un type sans timeframe connu.
  let changed = 0, orphans = 0
  for (const c of customs ?? []) {
    const v = c[field.id], tf = tfOf(c)
    const vals = typeof v === 'string' ? [v] : Array.isArray(v) ? v : []
    if (!vals.length) continue
    if (vals.some(x => convert(x, tf) !== x)) changed++
    if (vals.some(x => types.includes(x)) && !tf) orphans++
  }

  function apply() {
    if (orderedRows.length === 0 || types.length === 0) return
    confirm(`Transformer « ${field.label} » en grille ${orderedRows.length} timeframes × ${types.length} types ?${changed ? ` ${changed} trade${changed > 1 ? 's' : ''} déjà saisi${changed > 1 ? 's' : ''} ser${changed > 1 ? 'ont' : 'a'} converti${changed > 1 ? 's' : ''}.` : ''}`, 'Transformer', convertNow)
  }
  function convertNow() {
    run(async () => {
      await rewriteTrades(c => {
        const v = c[field.id], tf = tfOf(c)
        if (typeof v === 'string') { const n = convert(v, tf); return n !== v ? { ...c, [field.id]: n } : null }
        if (Array.isArray(v)) { const n = [...new Set(v.map(x => convert(x, tf)))]; return n.some((x, i) => x !== v[i]) || n.length !== v.length ? { ...c, [field.id]: n } : null }
        return null
      })
      const cols = field.options.filter(o => types.includes(o))
      const g: Grid = { rows: orderedRows, cols, cells: new Set(orderedRows.flatMap(r => cols.map(c => cell(r, c)))), rest: field.options.filter(o => !types.includes(o)).map(plain) }
      const options = gridOptions(g)
      await updateField(field.id, { options, exclusive: field.exclusive.map(plain).filter(x => options.includes(x)) })
      if (src && hideSource && src.active) await updateField(src.id, { active: false })
    }, { what: `transformer « ${field.label} » en grille` })
  }

  const toggleIn = (list: string[], v: string) => list.includes(v) ? list.filter(x => x !== v) : [...list, v]

  return (
    <div className="options grid-convert">
      <div className="muted small">Organiser par timeframe · chaque valeur devient « Timeframe — Type », affichée en grille comme les POI imbriqués.</div>

      <label>Reprendre le timeframe déjà saisi dans
        <select value={source} onChange={e => pickSource(e.target.value)}>
          <option value="">Aucune colonne</option>
          {candidates.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
      </label>

      <fieldset>
        <legend className="muted small">Timeframes (lignes)</legend>
        <div className="chips">
          {timeframes.map(t => (
            <button type="button" key={t} className={'chip' + (rows.includes(t) ? ' on' : '')} aria-pressed={rows.includes(t)} onClick={() => setRows(toggleIn(rows, t))}>{t}</button>
          ))}
        </div>
        <span className="muted small">Un timeframe manque ? Ajoute-le dans Listes communes, liste « Timeframes ».</span>
        {unknownInSource.length > 0 && (
          <span className="muted small">Pas dans la liste : {unknownInSource.join(', ')}. Les trades qui les utilisent garderont leur valeur seule.</span>
        )}
      </fieldset>

      <fieldset>
        <legend className="muted small">Types (colonnes) · les valeurs non cochées restent hors grille</legend>
        <div className="chips">
          {field.options.map(o => (
            <button type="button" key={o} className={'chip' + (types.includes(o) ? ' on' : '')} aria-pressed={types.includes(o)} onClick={() => setTypes(toggleIn(types, o))}>{o}</button>
          ))}
        </div>
      </fieldset>

      {src && src.active && (
        <label className="inline small"><input type="checkbox" checked={hideSource} onChange={e => setHideSource(e.target.checked)} /> Masquer ensuite « {src.label} » (ses données restent)</label>
      )}

      {confirmBox}
      <p className="muted small">
        {customs === null ? 'Lecture des trades…'
          : changed === 0 ? 'Aucun trade déjà saisi à convertir.'
          : `${changed} trade${changed > 1 ? 's' : ''} ser${changed > 1 ? 'ont' : 'a'} converti${changed > 1 ? 's' : ''}.`}
        {customs !== null && orphans > 0 && ` ${orphans} n'${orphans > 1 ? 'ont' : 'a'} pas de timeframe ${source ? 'reconnu' : '(aucune colonne choisie)'} : ${orphans > 1 ? 'ils gardent leur' : 'il garde sa'} valeur seule, toujours visible dans le tableau.`}
      </p>

      <div className="row-form">
        <button className="primary" disabled={!orderedRows.length || !types.length || customs === null} onClick={apply}>Créer la grille</button>
        <button onClick={onCancel}>Annuler</button>
      </div>
    </div>
  )
}
