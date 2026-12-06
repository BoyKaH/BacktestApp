import type { FieldType } from './types'

// Modèle de départ repris de la feuille « Listes » du fichier Excel.
// Tout est modifiable ensuite dans l'onglet Colonnes.
export interface TemplateField {
  label: string
  type: FieldType
  options: string[]
  exclusive: string[]
}

export const ICT_TEMPLATE: TemplateField[] = [
  {
    "label": "Biais HTF",
    "type": "select",
    "options": [
      "Bull",
      "Bear",
      "Neutre"
    ],
    "exclusive": []
  },
  {
    "label": "Timeframe du biais",
    "type": "select",
    "options": [
      "Monthly",
      "Weekly",
      "Daily",
      "H4",
      "H1"
    ],
    "exclusive": []
  },
  {
    "label": "Reversal ou Continuation",
    "type": "select",
    "options": [
      "Reversal",
      "Continuation"
    ],
    "exclusive": []
  },
  {
    "label": "Type du POI principal",
    "type": "select",
    "options": [
      "FVG",
      "iFVG",
      "Order Block",
      "Breaker",
      "BPR",
      "Rejection Block",
      "NWOG",
      "RTH Gap",
      "Opening Price",
      "Accumulation / Consolidation",
      "Aucune",
      "Autre — à préciser"
    ],
    "exclusive": []
  },
  {
    "label": "Timeframe du POI principal",
    "type": "select",
    "options": [
      "Monthly",
      "Weekly",
      "Daily",
      "H4",
      "H1",
      "M15",
      "M5",
      "N/A"
    ],
    "exclusive": []
  },
  {
    "label": "POI imbriqués / confluences",
    "type": "multiselect",
    "options": [
      "Monthly — FVG",
      "Monthly — iFVG",
      "Monthly — Order Block",
      "Weekly — FVG",
      "Weekly — iFVG",
      "Weekly — Order Block",
      "Weekly — Breaker",
      "Weekly — BPR",
      "Weekly — Rejection Block",
      "Daily — FVG",
      "Daily — iFVG",
      "Daily — Order Block",
      "Daily — Breaker",
      "Daily — BPR",
      "Daily — Rejection Block",
      "H4 — FVG",
      "H4 — iFVG",
      "H4 — Order Block",
      "H4 — Breaker",
      "H4 — BPR",
      "H4 — Rejection Block",
      "H1 — FVG",
      "H1 — iFVG",
      "H1 — Order Block",
      "H1 — Breaker",
      "H1 — BPR",
      "H1 — Rejection Block",
      "M15 — FVG",
      "M15 — iFVG",
      "M15 — Order Block",
      "M15 — Breaker",
      "M15 — Rejection Block",
      "M5 — FVG",
      "M5 — iFVG",
      "M5 — Order Block",
      "M5 — Breaker",
      "M5 — Rejection Block",
      "NWOG",
      "RTH Gap",
      "Opening Price"
    ],
    "exclusive": []
  },
  {
    "label": "TBL liquidée / manipulée avant entry",
    "type": "multiselect",
    "options": [
      "Asian H/L",
      "London H/L",
      "NY AM H/L",
      "NY PM H/L",
      "Cycle 90m H/L",
      "Cycle 30m H/L",
      "Cycle 10m H/L",
      "PDH/PDL",
      "PWH/PWL",
      "PMH/PML",
      "Aucune",
      "Autre — à préciser"
    ],
    "exclusive": [
      "Aucune"
    ]
  },
  {
    "label": "SMT",
    "type": "multiselect",
    "options": [
      "SMT sessions",
      "SMT 90 minutes",
      "SMT H/L low tf",
      "Aucune"
    ],
    "exclusive": [
      "Aucune"
    ]
  },
  {
    "label": "SMT adverse",
    "type": "multiselect",
    "options": [
      "SMT sessions",
      "SMT 90 minutes",
      "SMT H/L low tf",
      "Aucune"
    ],
    "exclusive": [
      "Aucune"
    ]
  },
  {
    "label": "Éléments du CSD",
    "type": "multiselect",
    "options": [
      "MSS",
      "iFVG",
      "FVG du nouvel orderflow",
      "Breaker",
      "Rejection Block",
      "Mitigation Block",
      "Autre — à préciser"
    ],
    "exclusive": []
  },
  {
    "label": "Déclencheur / zone d'exécution",
    "type": "select",
    "options": [
      "Retour dans FVG",
      "Retour dans iFVG",
      "Retour dans Order Block",
      "Retour dans Breaker",
      "Retour dans Mitigation Block",
      "Retour dans BPR",
      "Market / Early",
      "Autre — à préciser"
    ],
    "exclusive": []
  },
  {
    "label": "Displacement",
    "type": "checkbox",
    "options": [],
    "exclusive": []
  },
  {
    "label": "Liquidity Environment",
    "type": "select",
    "options": [
      "LRLR",
      "HRLR"
    ],
    "exclusive": []
  },
  {
    "label": "Timeframe d'entrée",
    "type": "select",
    "options": [
      "M15",
      "M5",
      "M3",
      "M1",
      "S15"
    ],
    "exclusive": []
  },
  {
    "label": "Placement du SL initial",
    "type": "select",
    "options": [
      "Derrière le swing du setup / CSD",
      "Derrière le PD Array d’entrée",
      "Derrière l’extrême de manipulation / liquidité sweepée"
    ],
    "exclusive": []
  },
  {
    "label": "Confluence 369",
    "type": "checkbox",
    "options": [],
    "exclusive": []
  }
]
