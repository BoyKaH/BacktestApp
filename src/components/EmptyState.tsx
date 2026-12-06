import { Link } from 'react-router-dom'

// Un seul état vide pour Dashboard et Analyse : il dit pourquoi il n'y a rien à montrer,
// au lieu de laisser chaque graphique répéter « Aucun trade résolu ».
export function EmptyState({ shown, inPeriod, total, sessions }: {
  shown: number      // trades après tous les filtres
  inPeriod: number   // trades de la période, avant le filtre par critères
  total: number      // trades résolus + non résolus de la sélection (= shown)
  sessions: number   // sessions sélectionnées
}) {
  let title: string
  let body: React.ReactNode
  if (sessions === 0) {
    title = 'Aucune session sélectionnée'
    body = <>Choisis une session dans les filtres, ou crée-en une dans <Link to="/sessions">Sessions</Link>.</>
  } else if (total === 0 && inPeriod === 0) {
    title = 'Aucun trade dans cette sélection'
    body = <>Les chiffres et les graphiques apparaîtront dès le premier trade résolu. Note-le dans <Link to="/saisie">Saisie</Link>, ou élargis la période si tu en attends déjà.</>
  } else if (total === 0) {
    title = `Les filtres écartent les ${inPeriod} trade${inPeriod > 1 ? 's' : ''} de la période`
    body = <>Retire un critère dans « Filtrer » pour les revoir.</>
  } else {
    title = `${shown} trade${shown > 1 ? 's' : ''}, aucun résolu`
    body = <>Il faut au moins un trade avec une issue (TP, SL ou BE) pour calculer un résultat. Complète l'issue dans <Link to="/saisie">Saisie</Link>.</>
  }
  return (
    <div className="card empty-state" role="status">
      <p className="empty-title">{title}</p>
      <p className="muted">{body}</p>
    </div>
  )
}
