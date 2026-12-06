import type { ReactNode } from 'react'

// En-tête de page du cahier : le mot en retrait, le chiffre qui compte en grand
// (même geste que « Observation n° N » sur la Saisie), puis une note.
export function PageHead({ title, figure, note, children }: {
  title: string
  figure: ReactNode
  note?: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="page-head">
      <div>
        <h1 className="page-title">{title} <span className="page-fig">{figure}</span></h1>
        {note && <p className="page-note">{note}</p>}
      </div>
      {children}
    </header>
  )
}
