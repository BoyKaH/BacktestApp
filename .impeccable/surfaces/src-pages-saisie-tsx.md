---
version: 1
slug: "src-pages-saisie-tsx"
primary_target: "src/pages/Saisie.tsx"
related_targets: ["src/components/TradeForm.tsx"]
---

# Saisie — surface brief

Mode: Operate. Primary surface of the app; first surface of the new visual world, which later extends to Dashboard, Analyse, Sessions, Colonnes.

Audience and job: the owner alone, during a replay session, app on a second screen at full width next to the chart, evening or daytime. Logs a trade in one go at close, or in two moments (context at entry, result at exit).

Success: a simple trade costs no more actions than before; nothing is lost (single local draft per session survives reload and navigation); every save is confirmed without looking for it; session figures show the n they rest on.

Anti-goals: slower than before; hidden criteria (no accordions or menus hiding options); decoration that pulls the eye from the chart; lab costume (graph paper, handwriting, glassware).

Untouched: data model, custom columns, stats computation, French copy voice (tutoiement).

Resolved open decisions: "Reprendre le contexte du trade précédent" copies every custom column value of the last trade (no new per-column setting). Accent is cobalt ink, not the vermilion of the card, so it never reads as a loss. Shortcut keys act when the group has focus.

## Direction contract

THESIS: A backtest is an experiment. Each trade is a numbered observation and every figure carries its n. Refuses the category default of a dark dashboard of rounded KPI tiles with one neon accent.

OWN-WORLD: Night-blue ink shell (#1f2c4a) over a cool paper ground (#f5f6f8 light, #11151f dark). Cobalt ink accent for selection and focus. Results only in TP green, SL vermilion, BE ochre. Hairline rules instead of floating cards; dense, aligned, tabular numerals; measurements written "valeur · n = 21 · [41–80 %]".

STORY: The trader sees which observation they are writing, picks the context without hunting, sees the result block and the save button at all times, and gets an explicit "Observation n° 13 enregistrée" before looking back at the chart.

FIRST VIEWPORT: Ink top bar (nav, session, theme). Below, a measure line: "Observation n° 13" at display scale on the left, the session's measurements (n, net R, win rate with interval, expectancy) on the right. Then two work areas: Contexte (date, time, direction, links, then every custom column laid out in multiple columns, all options visible) and a fixed-width Résultat panel on the right, sticky, ending with the save button that names the session. The observations table follows full width.

FORM: Le cahier de laboratoire, the user's choice (IMPECCABLE'S PICK, position 1 of my ordered list), seed:58106952fb3923ca

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
