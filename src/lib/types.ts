export type FieldType = 'select' | 'multiselect' | 'checkbox' | 'number' | 'text'

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  select: 'Choix unique',
  multiselect: 'Choix multiples',
  checkbox: 'Case à cocher',
  number: 'Nombre',
  text: 'Texte libre',
}

export interface Session {
  id: string
  name: string
  description: string | null
  archived: boolean
  created_at: string
  /** Backtest : où l'on s'est arrêté sur les charts (heure de New York). Absents tant que les colonnes n'existent pas en base. */
  resume_date?: string | null
  resume_time?: string | null
  resume_note?: string | null
}

export interface Field {
  id: string
  label: string
  type: FieldType
  options: string[]
  exclusive: string[]
  required: boolean
  position: number
  active: boolean
}

export type Outcome = 'TP' | 'SL' | 'BE' | 'Non résolu'
export type OutcomeNoBe = 'TP' | 'SL' | 'Non résolu'

export type CustomValue = string | string[] | boolean | number | null

export interface Trade {
  id: string
  session_id: string
  trade_date: string
  trade_time: string | null
  direction: 'Long' | 'Short'
  tv_links: string | null
  r_target: number | null      // vide dans le journal
  /** Journal : résultat réalisé en R, saisi à la main. Absent en backtest. */
  result_r?: number | null
  outcome: Outcome
  outcome_no_be: OutcomeNoBe | null
  r_max: number | null
  end_time: string | null
  comment: string | null
  /** Backtest : contrat travaillé (ex. MNQZ2026). Absent tant que la colonne n'a pas été ajoutée en base. */
  contract?: string | null
  custom: Record<string, CustomValue>
  created_at: string
}
