# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Un seul utilisateur : le propriétaire de l'app, trader qui backteste sa stratégie (méthode ICT, formation Trade Legacy) en rejouant le marché. Pas d'autres comptes prévus ; la connexion Supabase sert à protéger ses données, pas à gérer une équipe.

## Product Purpose

Journal de backtest. Il remplace un fichier Excel : on crée des sessions nommées librement (période, instrument, version de stratégie), on y saisit chaque trade selon des colonnes personnalisables, puis on lit les statistiques (dashboard, analyse par critère, Monte-Carlo, simulation de sorties, bilan des BE).

Usage principal : **la saisie**. La réussite, c'est de logguer un trade vite et sans friction pendant une séance de replay, sans casser la concentration sur le graphique. L'analyse vient ensuite, sur les données accumulées.

## Positioning

Outil sur mesure pour une seule méthode et un seul trader : les critères de saisie sont ceux de sa stratégie (biais HTF, POI, liquidité prise, SMT…), et les stats découpent les résultats selon ces mêmes critères pour voir lesquels portent une edge.

## Operating Context

- Séance de backtest en replay : le graphique est l'activité principale, l'app sert à noter chaque trade au fil de l'eau.
- Revue après coup : filtrer par critère, comparer des sessions, lire expectancy, drawdown, séries perdantes.
- Interface entièrement en français, tutoiement.

## Capabilities and Constraints

- **Colonnes libres (engagement ferme)** : les critères de saisie sont définis par l'utilisateur dans l'onglet Colonnes (types texte, nombre, liste, choix multiple, options exclusives). Le modèle ICT fourni n'est qu'un point de départ ; rien dans l'app ne doit supposer ces colonnes précises.
- Pages actuelles : Sessions, Saisie, Colonnes, Dashboard, Analyse.
- Résultats actuellement exprimés en R (R target, R max, issue TP / SL / BE, issue sans BE) ; le risque en % du compte n'intervient que dans le Monte-Carlo.
- Stack : React + TypeScript (Vite), Supabase (Postgres + auth, RLS), hébergé sur GitHub Pages via GitHub Actions à chaque push sur `main`. Pas de backend propre.
- Ordinateur uniquement (tranché le 2026-12-06) : la saisie se fait à côté du graphique de replay, sur un écran d'ordinateur. Le mobile doit rester lisible sans débordement, mais n'est pas un usage visé : pas de bouton collant, de pastilles de 44 px ni de barre compacte dédiés.

## Brand Commitments

- Nom : TradingBook (ex-BacktestApp, renommé le 2026-12-07 ; adresse boykah.github.io/TradingBook).
- Langue : français, ton direct et tutoyant, explications en clair (« Et si je sortais ailleurs ? », « Gagnants : ce que tu laisses »).

## Evidence on Hand

- Modèle de colonnes ICT : `src/lib/template.ts` (repris de la feuille « Listes » du fichier Excel d'origine).
- Schéma de données : `supabase/schema.sql`.
- Aucune donnée de démonstration, capture ou témoignage à publier : outil personnel, rien à inventer.

## Product Principles

1. **La saisie d'abord.** Chaque décision se juge à son coût pendant le replay : moins de clics, moins de lecture, focus clavier prévisible.
2. **Les colonnes appartiennent à l'utilisateur.** Aucune fonctionnalité ne code en dur un critère de stratégie ; tout passe par les colonnes définies.
3. **Des chiffres honnêtes.** Les stats doivent pouvoir être crues : pas d'arrondis flatteurs, signaler les échantillons trop petits.
4. **Outil personnel, pas produit vitrine.** Pas d'onboarding marketing ni de fonctions multi-utilisateurs tant que le besoin n'existe pas.
