// Colonnes « par timeframe » : chaque valeur s'écrit « Timeframe — Type » (ex. « H4 — FVG »).
// Rien de plus n'est stocké : la grille se déduit des valeurs elles-mêmes.
export const SEP = ' — '

// Sens accolé à une valeur (liste commune choisie dans la colonne, ex. Bullish / Bearish) : « H1 — FVG · Bullish ».
export const TAG_SEP = ' · '
/** Sépare une valeur saisie en valeur de base et sens accolé (si le suffixe est l'un des sens connus). */
export function splitTag(v: string, tags: string[]): [string, string | null] {
  for (const t of tags) if (v.endsWith(TAG_SEP + t)) return [v.slice(0, -(TAG_SEP.length + t.length)), t]
  return [v, null]
}
export const withTag = (base: string, tag: string | null) => (tag ? base + TAG_SEP + tag : base)

/** Valeurs qui n'ont pas de timeframe (niveaux horaires, « Aucune »…) : proposées hors grille par défaut. */
export const NOT_A_TYPE = /^(n\/?a|aucun|aucune|autre|nwog|ndog|rth gap|opening price|midnight)\b/i

export const inGrid = (o: string) => o.includes(SEP)
export const rowOf = (o: string) => o.slice(0, o.indexOf(SEP))
export const colOf = (o: string) => o.slice(o.indexOf(SEP) + SEP.length)
export const cell = (row: string, col: string) => row + SEP + col

/** Deux valeurs « Timeframe — Type » ou plus : la colonne s'affiche en grille. */
export const isGrouped = (options: string[]) => options.filter(inGrid).length >= 2

export interface Grid {
  rows: string[]        // timeframes, dans l'ordre
  cols: string[]        // types, dans l'ordre de première apparition
  cells: Set<string>    // combinaisons proposées
  rest: string[]        // valeurs hors grille (ex. NWOG, Aucune)
}

export function parseGrid(options: string[]): Grid {
  const rows: string[] = [], cols: string[] = []
  const cells = new Set<string>()
  for (const o of options.filter(inGrid)) {
    if (!rows.includes(rowOf(o))) rows.push(rowOf(o))
    if (!cols.includes(colOf(o))) cols.push(colOf(o))
    cells.add(o)
  }
  return { rows, cols, cells, rest: options.filter(o => !inGrid(o)) }
}

export function gridOptions(g: Grid): string[] {
  const out: string[] = []
  for (const r of g.rows) for (const c of g.cols) if (g.cells.has(cell(r, c))) out.push(cell(r, c))
  return [...out, ...g.rest]
}

/** Une valeur hors grille ne doit pas contenir le séparateur, sinon elle deviendrait une case. */
export const plain = (v: string) => (inGrid(v) ? rowOf(v) + ' (' + colOf(v) + ')' : v)
