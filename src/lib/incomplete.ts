import { isEmpty } from '../components/ValueInput'
import { rObtenu } from './r'
import type { Field, Trade } from './types'

export interface Missing { key: string; label: string }

/** Journal : ce qu'il reste à remplir sur un trade. Le commentaire ne compte jamais. */
export function missingOf(t: Trade, fields: Field[]): Missing[] {
  const out: Missing[] = []
  if (rObtenu(t) === null) out.push({ key: 'result', label: 'Résultat' })
  if (!t.tv_links?.trim()) out.push({ key: 'tv_links', label: 'Captures' })
  for (const f of fields) if (f.active && f.required && isEmpty(t.custom[f.id])) out.push({ key: f.id, label: f.label })
  return out
}
