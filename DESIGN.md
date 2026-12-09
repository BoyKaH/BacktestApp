---
name: TradingBook
description: Journal de backtest personnel, tenu comme un cahier de laboratoire où chaque trade est une observation numérotée.
colors:
  ink-shell: "#1f2c4a"
  ink-shell-raised: "#2a3a60"
  on-ink: "#eef1f8"
  on-ink-muted: "#b4bfd6"
  cobalt: "#2b55c9"
  cobalt-wash: "#e4ebfb"
  on-cobalt: "#ffffff"
  result-green: "#1b7a4e"
  result-green-wash: "#e1f2e9"
  result-vermilion: "#bf3a2b"
  result-vermilion-wash: "#fae5e2"
  result-ochre: "#87660f"
  result-ochre-wash: "#f5edd5"
  paper-ground: "#f5f6f8"
  paper-sheet: "#ffffff"
  paper-tint: "#eef0f4"
  row-hover: "#eef1f6"
  hairline: "#d6dae3"
  hairline-soft: "#e7eaf0"
  rule-strong: "#1f2c4a"
  ink-text: "#1a2030"
  graphite: "#586274"
  graphite-faint: "#626b7e"
  caution-wash: "#fbf3dc"
  caution-rule: "#e1c46e"
  caution-text: "#5f4a0d"
typography:
  display:
    fontFamily: "IBM Plex Mono, ui-monospace, Cascadia Mono, monospace"
    fontSize: "40px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.02em"
  measure:
    fontFamily: "IBM Plex Mono, ui-monospace, Cascadia Mono, monospace"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.2
  annotation:
    fontFamily: "IBM Plex Mono, ui-monospace, Cascadia Mono, monospace"
    fontSize: "12px"
    fontWeight: 400
  title:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    letterSpacing: "0.01em"
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    fontFeature: "tnum"
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    letterSpacing: "0.08em"
  caption:
    fontSize: "11px"
    fontWeight: 600
  notice:
    fontSize: "14px"
    fontWeight: 600
  heading:
    fontSize: "20px"
    fontWeight: 600
  display-compact:
    fontSize: "32px"
  display-phone:
    fontSize: "28px"
  measure-large:
    fontSize: "24px"
  input-phone:
    fontSize: "16px"
rounded:
  tick: "1px"
  bar: "2px"
  hair: "3px"
  sm: "4px"
spacing:
  hair: "4px"
  tight: "6px"
  gap: "10px"
  field: "14px"
  panel: "16px"
  section: "20px"
  column: "28px"
components:
  topbar:
    backgroundColor: "{colors.ink-shell}"
    textColor: "{colors.on-ink}"
    padding: "8px 24px"
  nav-tab:
    textColor: "{colors.on-ink-muted}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
  nav-tab-active:
    backgroundColor: "{colors.ink-shell-raised}"
    textColor: "{colors.on-ink}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
  chip:
    backgroundColor: "{colors.paper-tint}"
    textColor: "{colors.graphite}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
  chip-on:
    backgroundColor: "{colors.cobalt-wash}"
    textColor: "{colors.cobalt}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
  button-primary:
    backgroundColor: "{colors.cobalt}"
    textColor: "{colors.on-cobalt}"
    padding: "11px 14px"
  button-quiet:
    textColor: "{colors.cobalt}"
    padding: "5px 10px"
  input:
    backgroundColor: "{colors.paper-tint}"
    textColor: "{colors.ink-text}"
    padding: "8px 10px"
  resultat-panel:
    backgroundColor: "{colors.paper-sheet}"
    rounded: "{rounded.sm}"
    padding: "{spacing.panel}"
    width: "340px"
  tag-tp:
    backgroundColor: "{colors.result-green-wash}"
    textColor: "{colors.result-green}"
    rounded: "{rounded.hair}"
    padding: "1px 8px"
  tag-sl:
    backgroundColor: "{colors.result-vermilion-wash}"
    textColor: "{colors.result-vermilion}"
    rounded: "{rounded.hair}"
    padding: "1px 8px"
  tag-be:
    backgroundColor: "{colors.result-ochre-wash}"
    textColor: "{colors.result-ochre}"
    rounded: "{rounded.hair}"
    padding: "1px 8px"
---

# Design System: TradingBook

## Overview

**Creative North Star: "Le cahier de laboratoire"**

Un backtest est une expérience. Chaque trade est une observation numérotée (« Observation n° 13 »), et chaque chiffre agrégé porte le n sur lequel il repose et, quand il en a un, son intervalle : « 58 % · n = 21 · [41–80 %] ». Le système refuse le défaut de la catégorie, un tableau de bord sombre en tuiles KPI arrondies avec un seul accent néon.

Le monde est une coque d'encre bleu nuit posée sur un papier froid. La structure vient de filets fins et alignés plutôt que de cartes flottantes ; la densité est haute, les chiffres sont tabulaires et parlent dans une voix à chasse fixe. La couleur est rationnée : le cobalt dit « sélectionné, focalisé, action », et seuls les résultats (TP, SL, BE) ont droit au vert, au vermillon et à l'ocre. L'outil sert pendant un replay, à côté du graphique : rien ne doit tirer l'œil du graphique.

Le cahier est un registre de mesure, pas un costume : ni papier millimétré, ni écriture manuscrite, ni verrerie. État actuel : les cinq pages vivent dans ce monde. La Saisie porte la ligne de mesure complète ; Dashboard, Analyse, Sessions et Colonnes ouvrent sur un en-tête réglé (titre 15px, filet d'encre de 2px), le Dashboard remplace les tuiles KPI par une bande de mesures réglée, et les listes de Sessions et Colonnes sont des lignes séparées par des filets. Le corps de texte reste en system-ui ; le téléphone est pensé pour le Journal (voir Layout).

**Key Characteristics:**
- Coque d'encre bleu nuit, fond papier froid, clair par défaut avec thème sombre (Auto / Clair / Sombre).
- Filets de 1px pour structurer, un seul filet d'encre de 2px sous l'en-tête de mesure.
- Chiffres en IBM Plex Mono, mots en system-ui.
- Chaque mesure écrite avec son n et son intervalle.
- Cobalt pour la sélection, vert / vermillon / ocre pour les résultats seulement.
- Toutes les options visibles en pastilles, pilotables au clavier.

## Colors

Une encre bleu nuit et un papier froid, un seul accent cobalt, et une triade de résultats tenue à l'écart de tout le reste.

### Primary
- **Encre bleu nuit** (ink-shell): la barre supérieure et le filet fort sous l'en-tête de mesure (rule-strong) ainsi que la bordure du panneau Résultat. C'est la reliure du cahier.
- **Encre bleu nuit relevée** (ink-shell-raised): le remplissage de l'onglet de navigation actif et des contrôles posés sur la coque.
- **Cobalt** (cobalt): sélection, focus, action principale. Pastille cochée (texte et bordure), anneau de focus de 2px, bouton d'enregistrement, liens, bouton discret « Reprendre le contexte ».
- **Lavis cobalt** (cobalt-wash): fond de la pastille cochée, de la note de brouillon, de la ligne en cours de modification et de la sélection de texte.

### Secondary
- **Vert résultat** (result-green) et son lavis: TP, R positif, net et expectancy positifs, confirmation d'enregistrement, flash de la ligne enregistrée.
- **Vermillon résultat** (result-vermilion) et son lavis: SL, R négatif, erreurs de saisie et champ invalide.
- **Ocre résultat** (result-ochre) et son lavis: BE uniquement.

### Neutral
- **Papier froid** (paper-ground): fond de page.
- **Feuille** (paper-sheet): panneau Résultat, tableau, cartes.
- **Teinte papier** (paper-tint): fond des champs et des pastilles au repos.
- **Survol de ligne** (row-hover): survol des lignes du tableau.
- **Filet** (hairline) et **filet doux** (hairline-soft): séparateurs de sections, de mesures et de lignes du tableau.
- **Encre texte** (ink-text): texte courant et chiffres.
- **Graphite** (graphite): libellés, en-têtes de section, annotations n et intervalle.
- **Graphite pâle** (graphite-faint): placeholders, échantillons trop petits.
- **Avertissement** (caution-wash, caution-rule, caution-text): bandeaux d'avertissement (pages d'analyse).

### Thème sombre
Appliqué par `data-theme=dark`, ou par `prefers-color-scheme: dark` quand le thème est Auto. Mêmes rôles, valeurs : papier #11151f, feuille #171c28, teinte #1f2534, survol #1d2332, filet #2c3346, filet doux #232a3a, filet fort #4a5878, texte #e6e9f0, graphite #9aa4ba, graphite pâle #8590a8, coque #1a2440, coque relevée #26345a (Journal : #142d27 et #1f4038), cobalt #86a2f2 sur #233157 (texte sur cobalt #0c1222), vert #4fc48c sur #16301f, vermillon #f0735f sur #3a1f1b, ocre #d8b45a sur #322914.

### Named Rules
**The Results-Only Rule.** Le vert, le vermillon et l'ocre sont réservés aux résultats (TP, SL, BE, signe d'un R, net, expectancy) et à l'état qui en découle (enregistré, erreur). Le Sens (Long / Short) et toute donnée de contexte restent en couleur de texte.

**The Cobalt-Is-Choice Rule.** Le cobalt marque ce que l'utilisateur a choisi ou focalisé, jamais un résultat. Même les pastilles TP / SL / BE cochées sont en cobalt : la couleur du résultat appartient à la donnée enregistrée, pas au geste de saisie.

**The Ink-Trace Rule.** Une courbe de résultat (équité, petits multiples de sessions, médiane et bande du Monte-Carlo) se trace à l'encre (`--series` : #1f2c4a, #c3cce0 en sombre), jamais en cobalt. Le signe se lit dans le lavis : vert à 16 % au-dessus de zéro, vermillon à 16 % en dessous (`LineChart area="sign"`). Le drawdown reste vermillon, les barres mensuelles prennent leur signe.

## Typography

**Display Font:** IBM Plex Mono (avec ui-monospace, Cascadia Mono), auto-hébergée en 500 et 600
**Body Font:** system-ui (avec -apple-system, Segoe UI, Roboto)
**Label/Mono Font:** IBM Plex Mono pour tous les chiffres de mesure

**Character:** Une voix de registre à chasse fixe pour les chiffres, posée sur un texte système neutre. Le numéro d'observation est le plus grand élément de la page ; aucun titre en mots ne le dépasse.

### Hierarchy
- **Display** (600, 40px, interligne 1, -0.02em, Plex Mono; 32px sous 900px): le numéro d'observation « n° 13 », seul.
- **Measure** (600, 17px, Plex Mono): les mesures de la session dans l'en-tête (n, net, win rate, expectancy).
- **Measure large** (600, 24px, Plex Mono): les mesures de la bande du Dashboard, seules à dépasser le Measure de la Saisie.
- **Annotation** (400, 12px, Plex Mono, graphite): « · n = 21 · [41–80 %] » à côté d'une mesure.
- **Title** (600, 15px, graphite): « Observation » devant le numéro, et le titre de modification.
- **Body** (400, 13px, chiffres tabulaires): libellés de champs (600 en encre texte), pastilles, tableau.
- **Notice** (600, 14px): messages d'enregistrement et texte du bouton principal compact.
- **Heading** (600, 20px): le titre de la page de connexion et des pages hors cahier.
- **Label** (700, 12px, 0.08em, MAJUSCULES, graphite): les titres de section eux-mêmes (Contexte, Résultat, Observations de la session).
- **Caption** (600, 11px): badges, touches (kbd), graduations des graphiques, jours du calendrier. Rien ne descend en dessous. Les valeurs saisies dans un champ restent en encre texte (400) ; les libellés natifs sont en 600.

### Named Rules
**The Numeral Voice Rule.** IBM Plex Mono ne porte que des chiffres de mesure : numéro d'observation, mesures et bande de mesures du Dashboard, annotations n et intervalle, colonne n° et valeurs R du tableau, aperçu R du Résultat, lignes de statistiques, colonnes chiffrées de l'Analyse, info-bulles des graphiques, jours du calendrier. Les mots restent en system-ui (classe utilitaire `.num`).

**The n-Carried Rule.** Un chiffre agrégé s'écrit avec son n, puis son intervalle s'il existe : « valeur · n = 21 · [41–80 %] ». Un chiffre sans n n'est pas une mesure.

## Layout

En-tête de mesure en pleine largeur : observation à gauche, mesures à droite séparées par des filets verticaux, fermé par le filet d'encre de 2px. Dessous, deux zones de travail : Contexte (fluide) et Résultat (340px, collant à 64px du haut, hauteur limitée à la fenêtre avec défilement interne), espacées de 28px. Le tableau des observations suit en pleine largeur. Gouttière de page 24px (14px sous 900px), écart vertical entre blocs 20px.

Toutes les pages partagent le même bord : contenu aligné à gauche sur la gouttière de 24px, en-tête à 22px du haut, 20px entre blocs. Changer d'onglet ne déplace jamais le titre. La Saisie occupe toute la largeur ; Dashboard et Analyse s'arrêtent à 1488px ; Sessions, qui est une liste, à 1048px. Colonnes s'arrête à 1048px sur un écran étroit ; au-delà de 1400px elle passe à 1488px et place les listes communes dans un panneau de 380px à droite, qui reste en vue au défilement : on n'étire jamais une liste pour remplir l'écran, on donne la place à ce qui l'accompagne. Sur écran étroit, les listes communes viennent après les colonnes et avant le formulaire d'ajout.

Lien colonne ↔ liste commune : visible des deux côtés. La ligne d'une colonne porte un badge au trait (« Timeframes », « PD arrays ») à côté de son type ; la liste nomme les colonnes reliées et, si aucune ne l'est, propose de relier celles qui contiennent déjà au moins trois de ses valeurs. Survoler une liste éclaire ses colonnes.

Badges de la ligne d'une colonne dans Colonnes, un sens par couleur : cobalt plein = type, trait = liste commune, vermillon = « obligatoire », ocre = « masquée » et « hors liste » (à surveiller). Exception voulue à la Results-Only Rule, décidée le 2026-12-06 : ces badges ne portent jamais un résultat de trade, et le mot reste écrit, la couleur n'est jamais le seul signal.

Écritures de Colonnes : chaque changement s'affiche tout de suite, part dans une file (une écriture à la fois) et l'en-tête dit « Enregistrement… » puis « Enregistré à hh:mm ». Une erreur nomme l'action ratée et propose « Réessayer ». Tout retrait d'une valeur utilisée par des trades demande confirmation en citant leur nombre ; retirer un type ou un timeframe d'une grille demande toujours confirmation. Le type d'une colonne ne change qu'après un encadré qui dit ce que deviennent les trades ; une conversion qui perdrait une valeur est refusée. Le titre d'une ligne ouvre l'éditeur ; « Supprimer la colonne » est dans l'éditeur, pas sur la ligne.

Le Contexte commence par une rangée de base en grille (date 150px, heure 110px, sens, liens), puis le registre des critères (voir « Registre des critères »), chaque critère ouvert par un filet doux. Toutes les options sont visibles ; rien n'est replié.

Points de rupture de la Saisie : à 1100px le Résultat passe à 300px et les liens descendent sur leur propre ligne ; à 900px la gouttière se resserre, les mesures passent en grille 2 × 2 sans filets, la barre supérieure n'est plus collante et le Résultat colle à 12px ; sous 720px le Résultat s'empile sous le Contexte. 

**Téléphone (sous 720px, pensé pour le Journal).** Barre du haut sur une ligne : carnet, session, réglages (le nom de l'app disparaît). Les pages passent en onglets fixes en bas. Cibles de 44px, champs en 16px, aides clavier masquées. Le bouton d'enregistrement reste fixé au-dessus des onglets. Chaque trade est une carte (n°, date, heure, sens, issue, R) avec « Détails » pour le reste. Les filtres du Dashboard sont repliés. Sans carnet déjà choisi, un téléphone ouvre le Journal.

### Named Rules
**The Always-In-Reach Rule.** Le panneau Résultat et son bouton d'enregistrement restent visibles à côté du formulaire jusqu'à 720px.

## Elevation & Depth

Presque plat. La profondeur vient d'abord des filets et de la teinte : filet de 1px pour séparer, filet d'encre de 2px pour l'en-tête de mesure. Trois exceptions donnent de la matière sans charger : le fond de papier porte un grain très léger (bruit SVG, 7 % d'alpha en clair, 4,5 % en sombre, `--grain`) ; le panneau Résultat est la feuille qu'on tient en main, posée avec une ombre douce (`--sheet`) en plus de sa bordure d'encre ; les pastilles et le bouton d'enregistrement sont tactiles (filet d'ombre de 1px au repos, enfoncés de 1px avec ombre intérieure au clic, reflet d'1px sur le bouton). La barre supérieure est un aplat, séparé de la page par un filet. Les autres ombres restent réservées à ce qui flotte (bulles, info-bulles, popover, fiche qui vole).

### Shadow Vocabulary
- **Tactile** (`rgba(20, 30, 55, .07)` au repos, `.2` et `rgba(0, 0, 0, .25)` enfoncé): pastilles et bouton d'enregistrement.
- **Flottant** (`box-shadow: 0 8px 24px rgba(20, 30, 55, .14)`; sombre `0 10px 28px rgba(0, 0, 0, .5)`): popovers, info-bulles, fiche d'observation en vol.
- **Feuille** (`--sheet` : `0 1px 2px rgba(20, 30, 55, .06), 0 16px 34px -16px rgba(20, 30, 55, .3)` ; sombre : filet clair intérieur + `0 20px 44px -18px rgba(0, 0, 0, .75)`): panneau Résultat uniquement.

### Named Rules
**The Hairline Rule.** Aucun bloc posé dans la page ne porte d'ombre, sauf la feuille Résultat. Si un autre bloc a besoin de se détacher, il prend un filet.

## Shapes

Angles presque droits, deux rayons seulement : 4px pour tout ce qui est surface ou contrôle (boutons, champs, pastilles, cartes, panneau Résultat, onglets de navigation, popovers, bandeau d'avertissement) ; 3px pour les petites marques (étiquettes de résultat, badges, touches de raccourci, cases du calendrier). Les barres de données (axes du score, barres d'expectancy) sont à 2px. Bordures de 1px partout, une seule bordure de 2px (le filet de mesure). Aucune pilule ronde.

## Components

### Buttons
- **Shape:** bordure 1px, angles 4px, comme les champs.
- **Primary:** cobalt plein, texte blanc, 600. Le bouton d'enregistrement fait 15px, padding 11px 14px, et nomme la session : « Ajouter à « Nom de la session » ».
- **Quiet:** sans fond, filet en bordure, texte cobalt 13px. Pour les actions secondaires d'en-tête de section.
- **Link:** sans bordure, graphite souligné ; en vermillon pour renvoyer au champ en erreur.
- **Icon:** icônes SVG au trait 14px (crayon, croix), jamais de glyphe ; la croix de suppression en vermillon.
- **Hover / Focus:** la bordure fonce vers graphite pâle au survol ; focus par anneau cobalt de 2px décalé de 2px.

### Chips
- **Style:** fond teinte papier, filet en bordure, texte encre 13px aligné à gauche, hauteur minimale 30px, padding 4px 11px, 6px entre pastilles, angles 4px. Au repos, le libellé est lisible à pleine encre ; le survol fonce la bordure.
- **State:** cochée = lavis cobalt, bordure et texte cobalt, 600. Exposée par `aria-pressed`.
- **Raccourcis:** une touche (`kbd` 11px, 600, filet de 3px) posée sur le coin agit quand le groupe a le focus, et n'apparaît qu'à ce moment-là (focus au clavier) : au repos les pastilles ne portent que leur libellé. Elle passe en cobalt avec la pastille cochée.
- **Clavier:** un arrêt de tabulation par groupe, flèches, Début et Fin entre pastilles, Espace pour cocher.
- **Matrice:** quand six options ou plus partagent un préfixe « Groupe — Option » (timeframe — type de POI), elles forment une matrice : une ligne par préfixe (libellé graphite 12px 600), une colonne par suffixe dans l'ordre de première apparition. Un même type tombe toujours dans la même colonne ; une case absente reste vide. Les lignes ne passent jamais à la ligne ; les options sans préfixe ferment la matrice sur une ligne « Autres ». Sous 660px de zone de saisie, chaque ligne devient une rangée de pastilles qui passe à la ligne, en retrait de 78px après son libellé.

### Cards / Containers
- **Panneau Résultat:** feuille, bordure d'encre de 1px, angles 4px, padding 16px, écart interne 14px. Se termine par l'aperçu R obtenu / R sans BE entre deux filets, puis le bouton d'enregistrement.
- **Carte:** feuille, filet de 1px, angles 4px, padding 14px 16px. Enveloppe les graphiques, blocs de statistiques, tableaux et messages vides. Titre de carte = libellé de section (12px 700 majuscules graphite) avec, à droite, le bouton d'explication : icône SVG « i » au trait, 16px, graphite pâle, cobalt au survol ou ouvert.
- **Ligne de liste:** dans Sessions et Colonnes, chaque élément est une ligne sans fond, séparée par un filet de 1px (filet aussi au-dessus de la liste). La cible de glisser-déposer est marquée d'un trait cobalt de 2px en haut de la ligne.
- **Note de brouillon:** lavis cobalt, bordure cobalt, angles 4px, 13px.

### Inputs / Fields
- **Style:** fond teinte papier, filet de 1px, padding 8px 10px.
- **Libellé:** nom du champ en 600 encre texte au-dessus, groupe de 6px.
- **Focus:** contour cobalt de 2px et bordure cobalt.
- **Error:** bordure vermillon, libellé vermillon suivi de « · à compléter », groupe de pastilles cerné d'un pointillé vermillon décalé de 4px.

### Navigation
- **Barre:** coque d'encre, padding 8px 24px, collante. Nom de l'app en 700. Onglets en encre pâle (on-ink-muted), padding 6px 12px, angles 4px ; survol en on-ink ; actif = remplissage encre relevée, sans barre ni soulignement. Ce remplissage est un seul élément (`.nav-puck`) qui glisse d'un onglet à l'autre à chaque changement de page : transform, largeur et hauteur en 340ms `cubic-bezier(0.16, 1, 0.3, 1)`, première pose sans transition ; il ne glisse qu'à un changement de page et se recale sans glisser quand le menu change de taille (fenêtre, passage sur deux lignes) ; le libellé du nouvel onglet s'éclaire avec 120ms de retard pour arriver avec le fond ; sous `prefers-reduced-motion`, il saute sans glisser. La bascule de thème fait un fondu de 220ms (View Transitions) quand le navigateur le permet, sauf en mouvement réduit. À gauche, après le nom : le switch de carnet Backtest / Journal, carnet actif en segment plein clair. À droite : sélecteur de session sur fond encre relevée (220px max), puis un bouton Réglages qui ouvre une feuille avec le thème Auto / Clair / Sombre et la déconnexion. La barre tient sur une ligne dès 1024px ; les panneaux collants se calent sur sa hauteur réelle (`--topbar-h`).

- **Carnet Journal:** la coque passe en vert foncé (`--ink` #153a2c en clair, #142d27 en sombre), pour distinguer d'un coup d'œil le Journal du Backtest ; le vert doit rester sur toute la barre (confirmé le 2026-12-07). En sombre il est à la même profondeur que le bleu nuit. Le fond, les panneaux, les filets et le graphite sont eux aussi légèrement teintés de vert (demandé le 2026-12-07). Cobalt et couleurs de résultat gardent leur valeur et leur sens. Le carnet est aussi écrit dans le titre des pages (« · Journal ») et dans l'onglet du navigateur.

### Longues listes et suppression
Les trades s'affichent par tranches de 50, les plus récents d'abord (« Afficher 50 de plus », « Tout afficher »). Une suppression est immédiate ; « Annuler la suppression » flotte au bas de l'écran pendant 10 s. Après une modification, la liste revient sur le trade concerné.

### Trade à compléter (Journal)
Décidé le 2026-12-07 : date et sens suffisent pour enregistrer. Le résultat tient dans un seul champ, « Résultat (R) » (positif gagnant, négatif perdant, 0 break-even, vide pas encore noté), avec un bouton +/− pour les pavés numériques sans signe moins. Ni R target, ni R max, ni issue sans BE. Un trade est « à compléter » s'il lui manque le résultat, les captures ou une colonne cochée « À remplir » ; le commentaire ne compte jamais. Il porte une teinte ocre (à surveiller) et nomme ce qui manque : chaque nom ouvre le trade sur ce champ. En tête de Saisie, « n trades à compléter » les affiche seuls. Un trade sans résultat reste hors des statistiques.

### Critères vides
Laisser un critère vide est permis (parfois il n'y a rien à mettre) ; l'interface rappelle seulement ceux qui le sont, au cas où. Sans rouge ni ocre : ce n'est ni une erreur ni un résultat.
- **Marque d'état:** avant chaque libellé de critère, un anneau de 8px (filet 1,5px graphite pâle) tant qu'il est vide, un point cobalt plein dès qu'il a une réponse. Le libellé d'un critère renseigné passe en graphite 500 ; un critère vide garde son libellé en encre 600, donc ce qui reste à voir ressort à mesure que le formulaire se remplit. Les lecteurs d'écran entendent « (vide) ».
- **Compteur:** dans l'en-tête Contexte, « 4 / 16 renseignés » (chiffres en Plex Mono).
- **Rappel avant l'enregistrement:** au-dessus du bouton, jusqu'à quatre critères vides sont nommés en liens cobalt (« Laissés vides : … », un clic met le focus dessus) ; au-delà, leur seul nombre. Quand tout est rempli, rien. Les critères obligatoires manquants restent gérés par « À compléter », qui prend la place du rappel.

### Le trade qui se pose (signature de mouvement)
Le seul grand moment de l'app, sur le geste répété le plus souvent. Quand un enregistrement réussit, une fiche d'observation (« n° 13 · Long · TP · +2 R » : n° et R en Plex Mono 600, sens en graphite, étiquette d'issue) quitte le bouton d'enregistrement : elle apparaît en se soulevant (10px, inclinaison de -1,2°, 20 % du temps), puis vole en expo-out (`cubic-bezier(.16, 1, .3, 1)`) se poser sur sa ligne du tableau, à sa hauteur, et s'efface pendant que la ligne flashe en vert. Si la ligne est hors de l'écran, la fiche rejoint le n° d'observation en rétrécissant de moitié ; si les deux sont hors de vue, elle se soulève de 28px et s'efface sur place. 680ms (520ms sur place), Web Animations, aucune attente : le trade est déjà enregistré et le focus déjà rendu au Sens. Mouvement réduit ou navigateur sans `Element.animate` : pas de fiche. Module `lib/landing.ts`.

### Compteur à rouleaux
Le n° d'observation et les quatre mesures de la session roulent vers leur nouvelle valeur : chaque chiffre est une bande 0–9 qui glisse (640ms, expo-out), les unités d'abord puis 45ms de décalage par rang vers la gauche, après 520ms d'attente pour démarrer quand la fiche arrive. Signes, virgules et unités changent sans rouler ; les espaces restent insécables. Le décalage est en pourcentage de la bande, donc un changement de corps ne relance pas le roulement. Le texte réel est donné aux lecteurs d'écran, les bandes sont `aria-hidden`. Mouvement réduit : la valeur change sans rouler. Composant `Roll`.

### Observations table
- **Style:** 13px, sans retour à la ligne, en-têtes graphite 500 collants, lignes séparées par un filet doux, survol en teinte de survol. Colonnes actions et « n° » collantes à gauche, le numéro en Plex Mono et en graphite.
- **Résultat:** étiquettes TP / SL / BE en lavis de résultat, 12px 600, angles 3px ; R en vert ou vermillon selon le signe.
- **Ligne enregistrée:** flash du lavis vert vers transparent en 2,4s ease-out ; sous `prefers-reduced-motion`, lavis fixe sans animation. Ligne en cours de modification en lavis cobalt.

### Bande de mesures (Dashboard)
Cinq mesures en grille réglée sous les filtres, dans cet ordre : Net R, Expectancy, Win rate hors BE, Profit factor, Drawdown max. Chaque chiffre n'a qu'une place sur la page : ce qui est dans la bande ne se répète pas plus bas. libellé graphite 12px avec bouton d'explication, valeur Plex Mono 24px 600, puis annotations Plex Mono 12px graphite (n, intervalle). Le win rate porte la répartition des issues. Le profit factor prend le signe de son écart à 1 : vert au-dessus, vermillon en dessous. Filets verticaux entre mesures, filet bas ; deux colonnes sous 1000px. Pendant le chargement, chaque valeur affiche « … » et aucune annotation : jamais de zéro calculé sur une liste vide. Pas de jauge ni d'anneau décoratif, et pas de score composite.

### Détail (Dashboard)
Un seul bloc pleine largeur sous les graphiques, en trois colonnes de lignes de statistiques avec un intitulé de colonne en majuscules graphite 12px : Régularité (Sharpe, Sortino, SQN, Recovery factor), Gagnants et perdants (gain moyen, perte moyenne, leur rapport, séries max, série en cours), Mois (R moyen, trades par mois, mois perdants, mois sous 50 % de WR). Une colonne sous 900px. Les définitions sont dans le bouton ℹ, pas sous les chiffres.

### Onglets de vue (Analyse)
Quatre vues : Par critère (avec, en tête, les classements « Ce qui marche le mieux / le moins » tous critères confondus, 5 valeurs chacun), R max & BE, Simulation, Comparer les sessions. Les explications de méthode vivent dans les boutons ℹ des blocs ; ne restent en clair que les avertissements qui changent la lecture (lignes grisées d'échantillon trop petit, nombre de trades avec un R max). Rangée d'onglets sans fond posée sur un filet de 1px ; onglet actif en texte encre 600 souligné d'un trait cobalt de 2px (angles 0). Les contrôles segmentés (TP fixe / % du R target) suivent la pastille : sélection en lavis cobalt.

### En-tête de page
Toutes les pages reprennent le geste de la Saisie : le mot en retrait (15px 600 graphite), puis le chiffre qui compte en Plex Mono display (40px, 32px sous 900px), une note de 14px graphite, et le filet d'encre de 2px. Dashboard et Analyse : « n = N » trades résolus de la sélection ; Sessions : nombre de sessions ; Colonnes : nombre de colonnes. Pendant le chargement, le chiffre est « … ». Composant `PageHead`.

### Mesures de ligne
Dans les listes, le chiffre propre à chaque ligne se lit en Plex Mono : nombre de trades d'une session (20px 600, aligné à droite avant les actions, suivi de sa répartition TP / SL / BE), rang d'une colonne dans le formulaire (13px graphite pâle, à gauche du nom). Le rang est une information, pas une décoration : c'est l'ordre du formulaire de saisie.

### Répartition des issues
Gagnants, perdants et BE s'écrivent toujours en chiffres colorés Plex Mono (« 27 W · 24 L · 13 BE », ou TP / SL / BE quand on compte les issues saisies), en vert, vermillon et ocre ; le BE disparaît s'il vaut zéro. Là où il y a de la place (bande de mesures, lignes de Sessions), une barre de 6px les précède : trois segments proportionnels séparés de 2px de papier, 160px max (150px dans Sessions). La barre ne remplace jamais les chiffres. Dans un échantillon trop petit, les chiffres passent en graphite pâle. Composants `OutcomeCounts` et `OutcomeBar`.

### Measure header (signature)
L'observation en cours (« Observation n° 13 » en display), puis la confirmation d'enregistrement en vert 600 14px (`role=status`, « Observation n° 13 enregistrée · +2,0 R ») ; à droite, la liste de mesures. Fermée par le filet d'encre de 2px.

### Contrat et reprise (Backtest)
Champ « Contrat » (texte en majuscules, propositions tirées de la session) à côté de l'heure ; il reste d'un trade à l'autre, comme la date, qui vient du dernier trade **saisi** (jamais d'aujourd'hui). Sous le nom de la session et dans chaque ligne de Sessions : « Tu en étais sur MNQH2026, au 05/01/2026 ». La colonne du tableau n'apparaît qu'une fois un contrat noté.

### Journal au téléphone
Ordre : date, sens, résultat, captures, commentaire, enregistrer, puis « Colonnes » repliées (ouvertes en modification). C'est la seule exception à « pas de critère dans un accordéon » : au téléphone, le résultat passe avant.

### Confirmer et refuser sur place
Pas de boîte du navigateur : une confirmation `.warn` s'écrit sous le geste, le focus sur « Annuler ». Un nom refusé (vide, déjà pris) dit pourquoi sous le champ. Abandonner une modification changée demande une deuxième pression.

### Ce que les chiffres ont le droit de dire
Chaque chiffre porte son n ; l'expectancy porte son intervalle. Vert et vermillon dans les classements seulement quand tout l'intervalle est du même côté de zéro ; sinon « Pas encore concluant », en gris. Une session sans trade n'a ni chiffre ni meilleur résultat.

### Comparer (Dashboard du Journal)
Une seule comparaison à l'écran. Les valeurs de la colonne choisie (le plan par défaut, jamais changé par un filtre) avec n, expectancy et sa fourchette, win rate, Net R ; au téléphone, un bloc par valeur. La phrase n'existe que pour deux valeurs et ne conclut que si la fourchette de l'écart ne passe pas par zéro, avec 20 trades de chaque côté ; sinon « Pas encore concluant ».

### Registre des critères (Saisie)
Journal seulement : un critère « à remplir » encore vide porte un anneau ocre et la mention « à remplir » sur son libellé ; elle disparaît dès qu'il est renseigné. Jamais de rouge : ces critères n'empêchent pas l'enregistrement.
Les critères se lisent en rangées, de gauche à droite, dans l'ordre de la page Colonnes : une largeur d'écran différente ne les redistribue pas (jamais de colonnes CSS). Chaque critère s'élargit selon son nombre de pastilles (520px au plus). Les grilles « Timeframe — Type » gardent leur largeur naturelle, se rangent côte à côte et ouvrent leur rangée.

### Une information, une place (Saisie)
La session se lit dans la barre du haut et sur le bouton d'enregistrement, pas dans l'en-tête. « Où j'en étais » se lit dans l'en-tête, pas aussi sous le formulaire. Les raccourcis sont repliés sous « Raccourcis clavier ». « R sans BE » n'apparaît que pour une issue BE. Dans le tableau, le jour s'écrit avec la date.

### Rien de tapé ne se perd
Une saisie neuve a son brouillon par session, une modification le sien par trade. Quitter une modification (autre crayon, autre page) la laisse en attente : Saisie l'annonce (« Modification non enregistrée », Reprendre / Abandonner en deux pressions). Seuls l'enregistrement, « Annuler la modification » et « Abandonner » l'effacent.

### Champs et grilles
Le contour d'un champ de saisie (`--field-line`) tient 3:1 sur son fond ; les pastilles, qui portent leur libellé, gardent le filet. Sous 660px de zone de saisie, les grilles « Timeframe — Type » se replient en lignes : aucune option hors de vue.

### Listes communes et précision
Une colonne nomme ses réglages comme la grille se lit : « Lignes » (Timeframes), « Colonnes » ou « Valeurs », puis « Sur chaque case » (la précision, ex. Bullish / Bearish), suivis d'un « Aperçu à la saisie » qui montre le résultat. Une même liste ne sert pas deux fois dans la même colonne. Relier une liste propose toutes ses valeurs, et une valeur ajoutée ensuite est proposée d'office (les timeframes, eux, se choisissent grille par grille). Avec une précision haussière / baissière, le premier clic suit le sens du trade ; un clic sur une valeur cochée sans précision la décoche, il n'ajoute rien. La précision cochée est un coin sur la pastille (« Bu », « Be ») qui n'en change pas la largeur. Haussier : la pastille passe au vert ; baissier : au vermillon (exception voulue à la Results-Only Rule, demandée le 2026-12-08) ; cobalt pour une case cochée sans sens et pour les autres précisions (coin plein pour la première, au trait ensuite). Une légende au-dessus des pastilles dit l'ordre des clics ; clic droit ou Suppr décoche. Une valeur ou une précision retirée de sa liste reste visible sur le trade qui la porte (pastille en pointillé, groupe « Retirées » dans une grille) et un clic l'enlève. Tant que les listes ne sont pas lues sur le compte, Colonnes le dit et n'écrit rien, et Saisie prévient que les précisions manquent. Une réécriture des trades s'applique aussi aux brouillons. Sous 1400px, « Aller aux listes communes » mène au panneau. Un renommage part des trades, puis des colonnes, puis de la liste : interrompu, « Réessayer » le termine.

## Do's and Don'ts

### Do:
- **Do** écrire une erreur en trois temps : ce qui a échoué (« Impossible de charger les trades. »), pourquoi quand on le sait, et quoi faire (« vérifie ta connexion internet, puis réessaie »). Le texte technique du serveur n'apparaît jamais seul (`lib/errors.ts`).
- **Do** accorder les pluriels (« 1 trade », « 3 trades ») ; jamais de « trade(s) ».
- **Do** écrire chaque chiffre agrégé avec son n et, s'il existe, son intervalle : « valeur · n = 21 · [41–80 %] ».
- **Do** numéroter les trades comme des observations (« Observation n° N ») et garder le numéro comme plus grand élément de la page.
- **Do** composer chaque chiffre de mesure en IBM Plex Mono, avec chiffres tabulaires.
- **Do** proposer chaque option sous forme de pastille visible, avec focus itinérant et touche de raccourci quand elle existe.
- **Do** séparer par des filets de 1px et réserver le filet d'encre de 2px aux en-têtes (ligne de mesure, en-tête de page).
- **Do** afficher « … » tant que les données ne sont pas arrivées, jamais un zéro calculé.
- **Do** confirmer chaque enregistrement par un message `role=status` qui nomme le numéro d'observation.
- **Do** définir chaque nouvelle couleur pour les trois états de thème (clair, `data-theme=dark`, `prefers-color-scheme: dark` en Auto).

### Don't:
- **Don't** colorer en vert, vermillon ou ocre autre chose qu'un résultat ; le Sens reste en couleur de texte.
- **Don't** utiliser le cobalt pour signifier un gain ou une perte.
- **Don't** cacher les options d'un critère de saisie dans un menu déroulant, un accordéon ou un `<select>` natif.
- **Don't** poser une ombre sur un bloc de la page ; l'ombre est réservée à ce qui flotte et à la feuille Résultat.
- **Don't** construire un tableau de bord de tuiles KPI arrondies avec un accent néon.
- **Don't** costumer le cahier : ni papier millimétré, ni écriture manuscrite, ni verrerie.
- **Don't** poser une ligne de surtitre au-dessus d'un titre ; le libellé de section en majuscules est le titre lui-même.
- **Don't** utiliser un glyphe typographique comme icône ; les icônes sont des SVG au trait.
