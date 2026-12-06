import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { createField, deleteField, listFields, loadTemplate, renameOptionInTrades, updateField } from '../lib/api'
import { DownIcon, GripIcon, UpIcon, XIcon } from '../components/Icons'
import { PageHead } from '../components/PageHead'
import { explain } from '../lib/errors'
import { FIELD_TYPE_LABELS, type Field, type FieldType } from '../lib/types'

const hasOptions = (t: FieldType) => t === 'select' || t === 'multiselect'

export function FieldsPage() {
  const [fields, setFields] = useState<Field[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)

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
    <div className="page">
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

      <div className="list">
        {fields.map((f, i) => (
          <div key={f.id} className={'card field' + (f.active ? '' : ' archived') + (overId === f.id && dragId !== f.id ? ' drop-target' : '') + (dragId === f.id ? ' dragging' : '')}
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
            {openId === f.id && <FieldEditor field={f} run={run} />}
          </div>
        ))}
      </div>

      <NewField position={nextPosition} run={run} onCreated={id => setOpenId(id)} />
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

function FieldEditor({ field, run }: { field: Field; run: (fn: () => Promise<unknown>) => Promise<void> }) {
  const [label, setLabel] = useState(field.label)
  const [newOption, setNewOption] = useState('')
  const save = (patch: Partial<Omit<Field, 'id'>>) => run(() => updateField(field.id, patch))

  function setOptions(options: string[], exclusive = field.exclusive) {
    return save({ options, exclusive: exclusive.filter(x => options.includes(x)) })
  }
  function moveOption(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= field.options.length) return
    const o = [...field.options]
    ;[o[i], o[j]] = [o[j], o[i]]
    return setOptions(o)
  }

  return (
    <div className="field-editor">
      <div className="row-form">
        <label className="grow">Nom<input value={label} onChange={e => setLabel(e.target.value)} onBlur={() => label.trim() && label !== field.label && save({ label: label.trim() })} /></label>
        <label>Type
          <select value={field.type} onChange={e => save({ type: e.target.value as FieldType })}>
            {(Object.keys(FIELD_TYPE_LABELS) as FieldType[]).map(t => <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>)}
          </select>
        </label>
        <label className="inline"><input type="checkbox" checked={field.required} onChange={e => save({ required: e.target.checked })} /> Obligatoire</label>
      </div>

      {hasOptions(field.type) && (
        <div className="options">
          <div className="muted small">Valeurs possibles{field.type === 'multiselect' && ' · « exclusive » = ne peut pas être combinée avec une autre (ex. Aucune)'}</div>
          {field.options.map((o, i) => (
            <div key={o + i} className="option-row">
              <button className="icon" disabled={i === 0} onClick={() => moveOption(i, -1)} title="Monter" aria-label={`Monter la valeur ${o}`}><UpIcon /></button>
              <button className="icon" disabled={i === field.options.length - 1} onClick={() => moveOption(i, 1)} title="Descendre" aria-label={`Descendre la valeur ${o}`}><DownIcon /></button>
              <OptionInput value={o} label={`Valeur ${i + 1}`} onRename={v => {
                if (!v || v === o || field.options.includes(v)) return
                run(async () => {
                  await renameOptionInTrades(field.id, o, v)
                  await updateField(field.id, { options: field.options.map(x => x === o ? v : x), exclusive: field.exclusive.map(x => x === o ? v : x) })
                })
              }} />
              {field.type === 'multiselect' && (
                <label className="inline small"><input type="checkbox" checked={field.exclusive.includes(o)}
                  onChange={e => save({ exclusive: e.target.checked ? [...field.exclusive, o] : field.exclusive.filter(x => x !== o) })} /> exclusive</label>
              )}
              <button className="icon danger" title="Retirer" aria-label={`Retirer la valeur ${o}`} onClick={() => setOptions(field.options.filter(x => x !== o))}><XIcon /></button>
            </div>
          ))}
          <form className="option-row" onSubmit={e => {
            e.preventDefault()
            const v = newOption.trim()
            if (!v || field.options.includes(v)) return
            setOptions([...field.options, v])
            setNewOption('')
          }}>
            <input aria-label="Nouvelle valeur" placeholder="Ajouter une valeur" value={newOption} onChange={e => setNewOption(e.target.value)} />
            <button disabled={!newOption.trim()}>Ajouter</button>
          </form>
        </div>
      )}
    </div>
  )
}

function OptionInput({ value, label, onRename }: { value: string; label: string; onRename: (v: string) => void }) {
  const [v, setV] = useState(value)
  return <input className="grow" aria-label={label} value={v} onChange={e => setV(e.target.value)} onBlur={() => onRename(v.trim())}
    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
}
