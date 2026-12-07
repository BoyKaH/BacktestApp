import { useRef, useState } from 'react'

interface Ask { message: string; yes: string; run: () => void }

/** Confirmation écrite dans la page, à la place de la boîte du navigateur. */
export function useConfirm() {
  const [ask, setAsk] = useState<Ask | null>(null)
  const back = useRef<HTMLElement | null>(null)

  function close() {
    setAsk(null)
    requestAnimationFrame(() => { if (back.current?.isConnected) back.current.focus() })
  }
  function confirm(message: string, yes: string, run: () => void) {
    back.current = document.activeElement as HTMLElement | null
    setAsk({ message, yes, run })
  }
  const dialog = ask && (
    <div className="warn confirm" role="alertdialog" aria-label="Confirmation" onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); close() } }}>
      <p>{ask.message}</p>
      <div className="actions">
        <button type="button" className="danger" onClick={() => { ask.run(); close() }}>{ask.yes}</button>
        <button type="button" autoFocus onClick={close}>Annuler</button>
      </div>
    </div>
  )
  return [confirm, dialog] as const
}
