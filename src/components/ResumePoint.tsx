import { useEffect, useRef, useState, type FormEvent } from 'react'
import { updateSession } from '../lib/api'
import { useSessions } from '../lib/activeSession'
import { explain } from '../lib/errors'
import { dateFr } from '../lib/format'
import type { Session, Trade } from '../lib/types'

// Backtest : où l'on s'est arrêté sur les charts, noté une fois par session.
// Distinct du dernier trade saisi : on fait souvent défiler des jours sans setup.
export function ResumePoint({ session, lastTrade }: { session: Session; lastTrade: Trade | null }) {
  const { reload } = useSessions()
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const first = useRef<HTMLInputElement>(null)

  useEffect(() => { setOpen(false); setError(null) }, [session.id])
  useEffect(() => { if (open) first.current?.focus() }, [open])

  const has = Boolean(session.resume_date)

  function start() {
    // Sans point noté : on part du dernier trade saisi, il n'y a plus qu'à avancer.
    setDate(session.resume_date ?? lastTrade?.trade_date ?? '')
    setTime(session.resume_time?.slice(0, 5) ?? (has ? '' : lastTrade?.trade_time?.slice(0, 5) ?? ''))
    setNote(session.resume_note ?? '')
    setError(null)
    setOpen(true)
  }

  async function save(patch: Pick<Session, 'resume_date' | 'resume_time' | 'resume_note'>) {
    setBusy(true)
    setError(null)
    try {
      await updateSession(session.id, patch)
      await reload()
      setOpen(false)
    } catch (e) { setError(explain("enregistrer le point d'arrêt", e)) }
    finally { setBusy(false) }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!date) return
    void save({ resume_date: date, resume_time: time || null, resume_note: note.trim() || null })
  }

  if (open) {
    return (
      <form className="resume-edit" onSubmit={submit} onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}>
        <label>Arrêté au<input ref={first} type="date" value={date} required onChange={e => setDate(e.target.value)} /></label>
        <label>Heure (NY)<input type="time" value={time} onChange={e => setTime(e.target.value)} /></label>
        <label className="resume-note">Note<input value={note} placeholder="ex. fin de la session de Londres, en 5 min" maxLength={200} onChange={e => setNote(e.target.value)} /></label>
        <div className="resume-actions">
          <button type="submit" disabled={busy || !date}>Enregistrer</button>
          <button type="button" className="link" onClick={() => setOpen(false)}>Annuler</button>
          {has && <button type="button" className="link" disabled={busy} onClick={() => save({ resume_date: null, resume_time: null, resume_note: null })}>Effacer</button>}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    )
  }

  return (
    <p className="resume resume-point">
      {has ? <>
        Arrêté sur les charts au <b className="num">{dateFr(session.resume_date!)}</b>
        {session.resume_time && <> à <b className="num">{session.resume_time.slice(0, 5)}</b></>}
        {session.resume_note && <> · {session.resume_note}</>}
        {' '}<button type="button" className="link" onClick={start}>Modifier</button>
      </> : (
        <button type="button" className="link" onClick={start}>Noter où je m'arrête sur les charts</button>
      )}
    </p>
  )
}
