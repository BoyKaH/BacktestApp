# TradingBook

Journal de backtest : sessions nommées librement, colonnes de saisie personnalisables, dashboard de statistiques en R.

- Interface : React + TypeScript (Vite)
- Données : Supabase (Postgres + connexion), protégées par RLS
- Hébergement : GitHub Pages, déployé automatiquement à chaque push sur `main`

## Mise en place

1. Créer un projet Supabase, puis coller `supabase/schema.sql` dans **SQL Editor** et l'exécuter.
2. Mettre la Project URL et la clé publishable dans `src/config.ts`.
3. Dans les réglages du dépôt GitHub : **Pages → Source : GitHub Actions**.

## Développement local

```bash
npm install
npm run dev
```
