import { isEmpty } from '../components/ValueInput'
import { rObtenu } from './r'
import type { Field, Trade } from './types'

export interface Missing { key: string; label: string }

/** Une capture compte seulement si c'est un lien : du texte seul n'affiche rien à revoir. */
export const hasLink = (text: string | null | undefined) => /https?:\/\/\S+/.test(text ?? '')

/** Journal : ce qu'il reste à remplir sur un trade. Le commentaire ne compte jamais. */
export function missingOf(t: Trade, fields: Field[]): Missing[] {
  const out: Missing[] = []
  if (rObtenu(t) === null) out.push({ key: 'result', label: 'Résultat' })
  if (!hasLink(t.tv_links)) out.push({ key: 'tv_links', label: 'Captures' })
  for (const f of fields) if (f.active && f.required && isEmpty(t.custom[f.id])) out.push({ key: f.id, label: f.label })
  return out
}
