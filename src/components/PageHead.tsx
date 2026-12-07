import type { ReactNode } from 'react'
import { useMode } from '../lib/mode'

// En-tête de page du cahier : le mot en retrait, le chiffre qui compte en grand
// (même geste que « Observation n° N » sur la Saisie), puis une note.
export function PageHead({ title, figure, note, children }: {
  title: string
  figure: ReactNode
  note?: ReactNode
  children?: ReactNode
}) {
  const journal = useMode() === 'journal'
  return (
    <header className="page-head">
      <div>
        <h1 className="page-title">{title}{journal && <span className="page-book">· Journal</span>} <span className="page-fig">{figure}</span></h1>
        {note && <p className="page-note">{note}</p>}
      </div>
      {children}
    </header>
  )
}
