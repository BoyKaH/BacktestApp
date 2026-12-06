import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { createField, deleteField, listAllCustom, listFields, loadTemplate, renameOptionsInTrades, rewriteTrades, updateField } from '../lib/api'
import { DownIcon, GripIcon, LeftIcon, RightIcon, UpIcon, XIcon } from '../components/Icons'
import { PageHead } from '../components/PageHead'
import { explain } from '../lib/errors'
import { cell, colOf, gridOptions, isGrouped, parseGrid, plain, rowOf, SEP, type Grid } from '../lib/grid'
import { LINKABLE, LISTS, linkedTo, saveList, setLink, sortByList, usedIn, useLists, useTimeframes, type LinkKey, type ListKey, type Store } from '../lib/lists'
import { FIELD_TYPE_LABELS, type CustomValue, type Field, type FieldType } from '../lib/types'

const hasOptions = (t: FieldType) => t === 'select' || t === 'multiselect'

export function FieldsPage() {
  const [fields, setFields] = useState<Field[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  // Liste survolée dans le panneau : ses colonnes s'éclairent dans la liste de gauche.
  const [hlList, setHlList] = useState<ListKey | null>(null)
  const lists = useLists()

  const reload = useCallback(async () => {
    setFields(await listFields())
    setLoading(false)
  }, [])
  useEffect(() => { reload().catch(e => setError(explain('charger les colonnes', e))) }, [reload])

  async function run(fn: () => Promise<unknown>) {
    setError(null)
    try { await fn(); await reload() } catch (e) { setError(explain('enregistrer ce changement', e)) }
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
    await run(() => Promise.all(next.map((f, i) => (f.position !== i ? updateField(f.id, { position: i }) : null))))
  }

  const nextPosition = fields.reduce((m, f) => Math.max(m, f.position), -1) + 1

  return (
    <div className="page fields-page">
      <PageHead title="Colonnes" figure={loading ? '…' : fields.length}
        note={loading ? 'Chargement…' : `colonne${fields.length > 1 ? 's' : ''} · ${fields.filter(f => f.active).length} dans le formulaire, dans cet ordre`} />
      <p className="muted lede">
        Ces colonnes forment le formulaire de saisie et les colonnes du tableau. Les champs de base (date, heure, sens, liens TradingView, R target, issue, issue sans BE, R max, commentaire) sont toujours présents, car ils servent aux stats.
      </p>
      {error && <p className="error" role="alert">{error}</p>}

      {!loading && fields.length === 0 && (
        <div className="card empty">
          <p>Aucune colonne personnalisée.</p>
          <button className="primary" onClick={() => run(() => loadTemplate(0))}>Charger le modèle ICT de mon Excel</button>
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
              <button className="field-title" onClick={() => setOpenId(openId === f.id ? null : f.id)}>
                <span className="item-title">{f.label}</span>
                <span className="badge">{FIELD_TYPE_LABELS[f.type]}</span>
                {hasOptions(f.type) && <span className="muted small">{f.options.length} valeur{f.options.length > 1 ? 's' : ''}</span>}
                {listsOf(f, lists).map(k => <span key={k} className="badge list-badge" title={`Valeurs reliées à la liste commune « ${listLabel(k)} »`}>{listLabel(k)}</span>)}
                {f.required && <span className="badge">obligatoire</span>}
                {!f.active && <span className="badge muted-badge">masquée</span>}
              </button>
              <div className="actions">
                <button onClick={() => setOpenId(openId === f.id ? null : f.id)}>{openId === f.id ? 'Fermer' : 'Modifier'}</button>
                <button onClick={() => run(() => updateField(f.id, { active: !f.active }))}>{f.active ? 'Masquer' : 'Afficher'}</button>
                <button className="danger" onClick={() => {
                  if (window.confirm(`Supprimer la colonne « ${f.label} » ? Les valeurs déjà saisies pour cette colonne ne seront plus visibles. Pour la retirer du formulaire en gardant l'historique, utilise plutôt « Masquer ».`))
                    run(() => deleteField(f.id))
                }}>Supprimer</button>
              </div>
            </div>
            {openId === f.id && <FieldEditor field={f} fields={fields} run={run} />}
          </div>
        ))}
      </div>


      <aside className="shared-lists" aria-labelledby="shared-lists-title">
        <h2 id="shared-lists-title" className="sec-title">Listes communes</h2>
        <p className="muted small lede">Une valeur modifiée ici l'est dans toutes les colonnes reliées et dans les trades déjà saisis.</p>
        <div className="list">
          {LISTS.map(l => <SharedListCard key={l.key} list={l} fields={fields} run={run} onHighlight={setHlList} />)}
        </div>
      </aside>

      <div className="fields-new">
        <NewField position={nextPosition} run={run} onCreated={id => setOpenId(id)} />
      </div>
      </div>
    </div>
  )
}

const listLabel = (k: ListKey) => LISTS.find(l => l.key === k)?.label ?? k

/** Listes communes dont dépend une colonne : Timeframes pour une grille, plus sa liste reliée. */
function listsOf(f: Field, s: Store): ListKey[] {
  if (!hasOptions(f.type)) return []
  const out: ListKey[] = []
  if (isGrouped(f.options)) out.push('timeframes')
  const link = s.links[f.id]
  if (link) out.push(link)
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

function SharedListCard({ list, fields, run, onHighlight }: { list: (typeof LISTS)[number]; fields: Field[]; run: Run; onHighlight: (k: ListKey | null) => void }) {
  const s = useLists()
  const values = s.lists[list.key]
  const [open, setOpen] = useState(false)
  const users = linkedTo(fields, s, list.key)
  const candidates = users.length ? [] : linkCandidates(fields, s, list.key)

  const onChange: OnValues = (next, _exclusive, renames = {}) => {
    const removed = values.filter(t => !next.includes(t) && !(t in renames))
    for (const t of removed) {
      const using = usedIn(fields, s, list.key, t)
      if (using.length && !window.confirm(`Retirer « ${t} » de la liste ? Il ne sera plus proposé dans ${using.map(f => `« ${f.label} »`).join(', ')}. Les trades déjà saisis gardent leur valeur.`)) return
    }
    run(() => saveList(list.key, next, renames, removed))
  }

  return (
    <div className="card field shared-list" onMouseEnter={() => onHighlight(list.key)} onMouseLeave={() => onHighlight(null)}
      onFocus={() => onHighlight(list.key)} onBlur={() => onHighlight(null)}>
      <div className="field-head">
        <button className="field-title" onClick={() => setOpen(!open)}>
          <span className="item-title">{list.label}</span>
          <span className="muted small">{values.length} valeur{values.length > 1 ? 's' : ''}</span>
        </button>
        <div className="actions">
          <button onClick={() => setOpen(!open)}>{open ? 'Fermer' : 'Modifier'}</button>
        </div>
      </div>
      <p className="small shared-users">
        {users.length
          ? <><span className="muted">Reliée à </span>{users.map(f => f.label).join(', ')}</>
          : <span className="muted">Aucune colonne reliée.</span>}
      </p>
      {candidates.length > 0 && (
        <div className="link-suggest">
          <span className="muted small">Contiennent déjà ces valeurs :</span>
          {candidates.map(({ f, n }) => (
            <button key={f.id} className="chip" onClick={() => run(() => setLink(f, list.key as LinkKey))}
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
              {list.key !== 'timeframes' && ' Pour relier une colonne : Modifier la colonne, puis « Liste commune ».'}
            </div>
            <OptionList values={values} exclusive={[]} multiple={false} onChange={onChange} addLabel="Ajouter une valeur"
              clean={v => (v.includes(SEP.trim()) ? '' : v)} />
          </div>
        </div>
      )}
    </div>
  )
}

function NewField({ position, run, onCreated }: { position: number; run: (fn: () => Promise<unknown>) => Promise<void>; onCreated: (id: string) => void }) {
  const [label, setLabel] = useState('')
  const [type, setType] = useState<FieldType>('select')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!label.trim()) return
    await run(async () => {
      const f = await createField({ label: label.trim(), type, options: [], exclusive: [], required: false, active: true, position })
      onCreated(f.id)
      setLabel('')
    })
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

type Run = (fn: () => Promise<unknown>) => Promise<void>
type OnValues = (values: string[], exclusive: string[], renames?: Record<string, string>) => void

function FieldEditor({ field, fields, run }: { field: Field; fields: Field[]; run: Run }) {
  const [label, setLabel] = useState(field.label)
  const [converting, setConverting] = useState(false)
  const save = (patch: Partial<Omit<Field, 'id'>>) => run(() => updateField(field.id, patch))
  const grouped = hasOptions(field.type) && isGrouped(field.options)
  const s = useLists()
  const link = s.links[field.id] ?? null
  const linked = link ? s.lists[link] : null

  const setValues: OnValues = (values, exclusive, renames) => run(async () => {
    if (renames && Object.keys(renames).length) await renameOptionsInTrades(field.id, renames)
    await updateField(field.id, { options: values, exclusive: exclusive.filter(x => values.includes(x)) })
  })

  return (
    <div className="field-editor">
      <div className="row-form">
        <label className="grow">Nom<input value={label} onChange={e => setLabel(e.target.value)} onBlur={() => label.trim() && label !== field.label && save({ label: label.trim() })} /></label>
        <label>Type
          <select value={field.type} onChange={e => save({ type: e.target.value as FieldType })}>
            {(Object.keys(FIELD_TYPE_LABELS) as FieldType[]).map(t => <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>)}
          </select>
        </label>
        {hasOptions(field.type) && (
          <label>Liste commune
            <select value={link ?? ''} onChange={e => run(() => setLink(field, (e.target.value || null) as LinkKey | null))}>
              <option value="">Aucune (valeurs propres)</option>
              {LINKABLE.map(l => <option key={l.key} value={l.key}>{l.label}</option>)}
            </select>
          </label>
        )}
        <label className="inline"><input type="checkbox" checked={field.required} onChange={e => save({ required: e.target.checked })} /> Obligatoire</label>
      </div>

      {grouped && <GridEditor field={field} run={run} linked={linked} linkLabel={LINKABLE.find(l => l.key === link)?.label} />}

      {hasOptions(field.type) && !grouped && !converting && (
        <div className="options">
          <div className="options-head">
            <span className="muted small">
              {linked ? `Valeurs de la liste « ${LINKABLE.find(l => l.key === link)?.label} » proposées dans cette colonne` : 'Valeurs possibles'}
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
                    onClick={() => setValues(on ? field.options.filter(x => x !== v) : sortByList([...field.options, v], linked), field.exclusive)}>{v}</button>
                })}
              </div>
              <div className="muted small grid-rest-head">Valeurs hors liste{field.type === 'multiselect' && ' · « exclusive » = ne peut pas être combinée avec une autre (ex. Aucune)'}</div>
              <OptionList values={field.options.filter(v => !linked.includes(v))} exclusive={field.exclusive} multiple={field.type === 'multiselect'}
                onChange={(rest, exclusive, renames) => setValues([...field.options.filter(v => linked.includes(v)), ...rest], exclusive, renames)} />
            </>
          ) : (
            <OptionList values={field.options} exclusive={field.exclusive} multiple={field.type === 'multiselect'} onChange={setValues} />
          )}
        </div>
      )}

      {hasOptions(field.type) && !grouped && converting && (
        <GridConvert field={field} fields={fields} run={run} onCancel={() => setConverting(false)} />
      )}
    </div>
  )
}

// Liste de valeurs : renommer (les trades suivent), réordonner, retirer, ajouter, marquer « exclusive ».
function OptionList({ values, exclusive, multiple, onChange, clean = v => v, addLabel = 'Ajouter une valeur' }: {
  values: string[]; exclusive: string[]; multiple: boolean; onChange: OnValues; clean?: (v: string) => string; addLabel?: string
}) {
  const [newOption, setNewOption] = useState('')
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
            if (!v || v === o || values.includes(v)) return
            onChange(values.map(x => x === o ? v : x), exclusive.map(x => x === o ? v : x), { [o]: v })
          }} />
          {multiple && (
            <label className="inline small"><input type="checkbox" checked={exclusive.includes(o)}
              onChange={e => onChange(values, e.target.checked ? [...exclusive, o] : exclusive.filter(x => x !== o))} /> exclusive</label>
          )}
          <button className="icon danger" title="Retirer" aria-label={`Retirer la valeur ${o}`} onClick={() => onChange(values.filter(x => x !== o), exclusive)}><XIcon /></button>
        </div>
      ))}
      <form className="option-row" onSubmit={e => {
        e.preventDefault()
        const v = clean(newOption.trim())
        if (!v || values.includes(v)) return
        onChange([...values, v], exclusive)
        setNewOption('')
      }}>
        <input aria-label={addLabel} placeholder={addLabel} value={newOption} onChange={e => setNewOption(e.target.value)} />
        <button disabled={!newOption.trim()}>Ajouter</button>
      </form>
    </>
  )
}

function OptionInput({ value, label, onRename, className = 'grow' }: { value: string; label: string; onRename: (v: string) => void; className?: string }) {
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  return <input className={className} aria-label={label} value={v} onChange={e => setV(e.target.value)} onBlur={() => onRename(v.trim())}
    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
}

// Grille timeframe × type : les lignes viennent de la liste commune des timeframes (dans son ordre),
// les colonnes (types) se renomment ici (les trades suivent), chaque case se coche ou non.
function GridEditor({ field, run, linked, linkLabel }: { field: Field; run: Run; linked: string[] | null; linkLabel?: string }) {
  const timeframes = useTimeframes()
  const parsed = parseGrid(field.options)
  const g = { ...parsed, rows: sortByList(parsed.rows, timeframes), cols: linked ? sortByList(parsed.cols, linked) : parsed.cols }
  const [newCol, setNewCol] = useState('')
  const addable = timeframes.filter(t => !g.rows.includes(t))
  const addableCols = linked ? linked.filter(c => !g.cols.includes(c)) : []

  function commit(next: Grid, exclusive = field.exclusive, renames: Record<string, string> = {}) {
    return run(async () => {
      if (Object.keys(renames).length) await renameOptionsInTrades(field.id, renames)
      const options = gridOptions({ ...next, rows: sortByList(next.rows, timeframes), cols: linked ? sortByList(next.cols, linked) : next.cols })
      await updateField(field.id, { options, exclusive: exclusive.filter(x => options.includes(x)) })
    })
  }
  const swap = (list: string[], i: number, j: number) => { const o = [...list]; [o[i], o[j]] = [o[j], o[i]]; return o }
  const okName = (v: string, list: string[]) => !!v && !v.includes(SEP.trim()) && !list.includes(v)

  function renameCol(c0: string, v: string) {
    if (!okName(v, g.cols)) return
    const renames: Record<string, string> = {}
    const cells = new Set<string>()
    for (const c of g.cells) if (colOf(c) === c0) { renames[c] = cell(rowOf(c), v); cells.add(renames[c]) } else cells.add(c)
    commit({ ...g, cols: g.cols.map(x => x === c0 ? v : x), cells }, field.exclusive, renames)
  }
  function toggle(r: string, c: string) {
    const cells = new Set(g.cells)
    if (cells.has(cell(r, c))) cells.delete(cell(r, c)); else cells.add(cell(r, c))
    // La grille se déduit des valeurs : une ligne dont on décoche la dernière case disparaît, on garde donc au moins une case.
    if (!cells.size) return
    commit({ ...g, cells })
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
  const dropRow = (r: string) => commit({ ...g, rows: g.rows.filter(x => x !== r), cells: new Set([...g.cells].filter(c => rowOf(c) !== r)) })
  const dropCol = (c0: string) => commit({ ...g, cols: g.cols.filter(x => x !== c0), cells: new Set([...g.cells].filter(c => colOf(c) !== c0)) })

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
                  {linked ? <span className="grid-col-name">{c}{!linked.includes(c) && <span className="badge muted-badge" title="Pas dans la liste commune">hors liste</span>}</span>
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
                  {!timeframes.includes(r) && <span className="badge muted-badge" title="Ce timeframe n'est pas dans la liste commune : ajoute-le dans Listes communes ou retire cette ligne.">hors liste</span>}
                  <button className="icon danger" disabled={g.rows.length < 2} onClick={() => dropRow(r)} title="Retirer de cette grille" aria-label={`Retirer le timeframe ${r} de cette grille`}><XIcon /></button>
                </th>
                {g.cols.map(c => (
                  <td key={c}>
                    <input type="checkbox" checked={g.cells.has(cell(r, c))} onChange={() => toggle(r, c)} aria-label={cell(r, c)} />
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

      <div className="muted small grid-rest-head">Valeurs hors grille{field.type === 'multiselect' && ' · « exclusive » = ne peut pas être combinée avec une autre'}</div>
      <OptionList values={g.rest} exclusive={field.exclusive} multiple={field.type === 'multiselect'} clean={plain}
        onChange={(rest, exclusive, renames) => commit({ ...g, rest }, exclusive, renames)} />
    </div>
  )
}

const NOT_A_TF = /^(n\/?a|aucun|aucune|autre|-)$/i
// Valeurs qui n'ont pas de timeframe (niveaux horaires, « Aucune »…) : proposées hors grille par défaut.
const NOT_A_TYPE = /^(n\/?a|aucun|aucune|autre|nwog|ndog|rth gap|opening price|midnight)\b/i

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
  const convert = (v: string, tf: string | null) => types.includes(v) ? (tf ? cell(tf, v) : v) : plain(v)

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
    if (!window.confirm(`Transformer « ${field.label} » en grille ${orderedRows.length} timeframes × ${types.length} types ?${changed ? `\n\n${changed} trade${changed > 1 ? 's' : ''} déjà saisi${changed > 1 ? 's' : ''} ser${changed > 1 ? 'ont' : 'a'} converti${changed > 1 ? 's' : ''}.` : ''}`)) return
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
    })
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
