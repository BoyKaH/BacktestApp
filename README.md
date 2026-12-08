# TradingBook

Journal de backtest et de trading : sessions nommées librement, colonnes de saisie personnalisables, dashboard de statistiques en R.

- Interface : React + TypeScript (Vite)
- Données : Supabase (base Postgres + connexion), protégées par RLS : chaque compte ne voit que ses propres données
- Hébergement : GitHub Pages, déployé automatiquement à chaque modification de la branche `main`

## Aperçu

> Captures réalisées avec des données de démonstration fictives.

Deux carnets dans la même app : **Backtest** pour étudier un setup sur l'historique, **Journal** pour tes trades réels.

**Saisie** : le formulaire est construit à partir de tes colonnes (ici le modèle ICT fourni), le R obtenu se calcule tout seul et les stats de la session restent sous les yeux.

![Saisie d'une observation de backtest](docs/screenshots/saisie.png)

**Tableau** : chaque observation de la session, avec ses critères, modifiable ou supprimable en un clic.

![Tableau des observations d'une session](docs/screenshots/tableau.png)

**Dashboard** : Net R, expectancy, win rate et profit factor avec leur intervalle de confiance, courbe d'équité, drawdown, R par mois, distribution des R, calendrier et indicateurs de régularité (Sharpe, Sortino, SQN…).

![Dashboard du backtest](docs/screenshots/dashboard-backtest.png)

**Analyse** : les résultats découpés par critère (sens, jour, heure, R target ou n'importe laquelle de tes colonnes), ce qui marche le mieux et le moins, l'impact du R max et du BE, la simulation de cibles et la comparaison des sessions.

![Analyse par critère](docs/screenshots/analyse.png)

**Journal** : saisie rapide du résultat en R, et une comparaison qui dit si tes trades « dans le plan » font vraiment mieux que les autres.

![Dashboard du journal avec la comparaison dans le plan / hors plan](docs/screenshots/dashboard-journal.png)

![Saisie et tableau du journal](docs/screenshots/saisie-journal.png)

**Export CSV** : une ligne par trade, toutes sessions choisies, à ouvrir dans Excel ou à donner à une IA.

![Export CSV des sessions](docs/screenshots/export.png)

---

## Installer ta propre copie (gratuit, sans rien installer sur ton PC)

Tu vas avoir **ton** site et **ta** base de données, totalement séparés de ceux des autres. Personne d'autre (pas même l'auteur de ce dépôt) n'a accès à tes trades.

Il te faut :

- un compte **GitHub** (gratuit) : <https://github.com/signup>
- un compte **Supabase** (gratuit) : <https://supabase.com>, bouton *Start your project* (tu peux te connecter avec ton compte GitHub)

Compte environ 15 minutes. Tout se fait dans le navigateur.

Dans la suite, remplace :

- `<pseudo>` par ton nom d'utilisateur GitHub (ex. `jean-dupont`)
- `<dépôt>` par le nom de ta copie (par défaut `TradingBook`)

L'adresse finale de ton site sera : `https://<pseudo>.github.io/<dépôt>/`

### Étape 1 : copier le code sur ton compte GitHub (fork)

1. Connecté à GitHub, ouvre la page de ce dépôt.
2. Clique sur **Fork** (en haut à droite), puis **Create fork**. Tu peux garder le nom `TradingBook` ou en choisir un autre.
3. Tu arrives sur `https://github.com/<pseudo>/<dépôt>` : c'est ta copie.

> Ne nomme pas ta copie `<pseudo>.github.io` : garde un nom simple comme `TradingBook`.

### Étape 2 : créer ton projet Supabase

1. Sur <https://supabase.com/dashboard>, clique **New project**.
2. Choisis un nom (ex. `TradingBook`), un mot de passe de base de données (note-le quelque part, il ne servira pas dans l'app) et une région proche de toi (ex. *Europe*).
3. Clique **Create new project** et attends une à deux minutes que le projet soit prêt.

### Étape 3 : créer les tables (un seul copier-coller)

1. Dans ta copie GitHub, ouvre le fichier [`supabase/schema.sql`](supabase/schema.sql), puis clique sur l'icône **Copy raw file** (deux carrés, en haut à droite du fichier).
2. Dans Supabase, menu de gauche : **SQL Editor**, puis **New query** (ou le **+**).
3. Colle tout le contenu et clique **Run**.
4. Tu dois voir *Success. No rows returned*. Dans **Table Editor**, trois tables apparaissent : `sessions`, `fields`, `trades`.

C'est tout pour la base : le dossier `supabase/migrations/` ne te concerne pas pour une installation neuve (`schema.sql` contient déjà tout).

### Étape 4 : créer ton compte de connexion

L'app n'a pas de bouton « S'inscrire » : tu crées ton compte toi-même dans Supabase, et personne d'autre ne peut s'en créer un sur ton projet.

1. Supabase → **Authentication** → **Users** → **Add user** → **Create new user**.
2. Mets ton e-mail et un mot de passe (8 caractères minimum), coche **Auto Confirm User**, puis **Create user**.
3. Puis **Authentication** → **Sign In / Providers** (ou *Providers*) → section **Email** / *User Signups* : **désactive** *Allow new users to sign up* et enregistre. Ainsi, personne ne peut se créer un compte sur ton projet à ta place.
4. Enfin **Authentication** → **URL Configuration** :
   - **Site URL** : `https://<pseudo>.github.io/<dépôt>/`
   - **Redirect URLs** → **Add URL** : `https://<pseudo>.github.io/<dépôt>/**`

   (Ça sert aux e-mails envoyés par Supabase, par exemple pour réinitialiser un mot de passe : le lien te ramènera sur ton site.)

### Étape 5 : relier ton site à ta base Supabase

Tu n'as **aucun fichier à modifier** : tu donnes deux valeurs à GitHub, qui les met dans le site à chaque déploiement.

1. Récupère tes deux valeurs dans Supabase :
   - **Project URL** : bouton **Connect** en haut de la page du projet, ou **Project Settings** → **Data API**. Elle ressemble à `https://abcdefghijkl.supabase.co`.
   - **Publishable key** : **Project Settings** → **API Keys**. Elle commence par `sb_publishable_`. (Si tu ne vois que des clés *anon* / *service_role*, prends la clé **anon public**.)

   > Ces deux valeurs sont publiques par nature, c'est normal qu'elles soient dans le site. N'utilise **jamais** la clé *secret* (`sb_secret_…`) ni la clé *service_role* : celles-là donnent tous les droits et ne doivent aller nulle part.

2. Sur GitHub, dans ta copie : **Settings** → **Secrets and variables** → **Actions** → onglet **Variables** → **New repository variable**, et crée ces deux variables :

   | Name | Value |
   | --- | --- |
   | `SUPABASE_URL` | ta Project URL |
   | `SUPABASE_PUBLISHABLE_KEY` | ta publishable key |

   Attention : onglet **Variables**, pas *Secrets*.

Le chemin du site (`/<dépôt>/`) est calculé tout seul à partir du nom de ta copie : rien à régler.

### Étape 6 : activer GitHub Pages et publier

1. Dans ta copie : **Settings** → **Pages** → **Build and deployment** → **Source** : choisis **GitHub Actions**.
2. Onglet **Actions** de ta copie. Sur un fork, GitHub les bloque au départ : clique **I understand my workflows, go ahead and enable them**.
3. Dans la liste de gauche, clique **Déploiement GitHub Pages**, puis **Run workflow** → **Run workflow**.
4. Attends la coche verte (1 à 2 minutes). Ton site est en ligne à `https://<pseudo>.github.io/<dépôt>/`.

### Étape 7 : première connexion

1. Ouvre `https://<pseudo>.github.io/<dépôt>/` et connecte-toi avec l'e-mail et le mot de passe de l'étape 4.
2. Onglet **Colonnes** : crée tes critères, ou clique **Charger le modèle de colonnes ICT** pour partir d'une base toute prête, que tu modifies ensuite comme tu veux.
3. Onglet **Sessions** : crée ta première session, puis saisis tes trades dans **Saisie**.

Astuce : sur téléphone, « Ajouter à l'écran d'accueil » crée une icône comme une app.

---

## En cas de problème

| Ce que tu vois | Solution |
| --- | --- |
| Page blanche ou erreur 404 | Vérifie l'étape 6 (Source = GitHub Actions) et que le dernier déploiement dans **Actions** a une coche verte. Attends une minute et recharge. |
| « Projet Supabase non configuré » | Les variables de l'étape 5 manquent ou sont mal nommées (exactement `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY`, dans l'onglet *Variables*). Corrige-les, puis relance le déploiement (**Actions** → **Déploiement GitHub Pages** → **Run workflow**). |
| « E-mail ou mot de passe incorrect » | Vérifie le compte dans Supabase → Authentication → Users. Tu peux y changer le mot de passe (menu *…* de l'utilisateur). |
| « E-mail pas encore confirmé » | Tu as oublié *Auto Confirm User* : dans Authentication → Users, ouvre l'utilisateur et confirme-le, ou supprime-le et recrée-le. |
| Erreur « relation … does not exist » ou « la base n'est pas prête » | L'étape 3 n'a pas été faite (ou pas en entier) : recolle tout `supabase/schema.sql` et clique Run. Le relancer ne supprime rien. |
| Le projet Supabase est « paused » | Sur l'offre gratuite, un projet sans activité pendant une semaine est mis en pause. Clique **Restore project** dans Supabase ; tes données sont conservées. |

## Recevoir les nouveautés

Quand le dépôt d'origine évolue, ta copie ne bouge pas toute seule.

1. Sur ta copie GitHub, clique **Sync fork** → **Update branch**. Le site se redéploie tout seul.
2. Si la mise à jour ajoute un fichier dans `supabase/migrations/` (daté après ton installation), copie-le dans Supabase → SQL Editor → Run, comme à l'étape 3. Les notes de mise à jour le signalent.

Tes réglages (variables de l'étape 5) ne sont jamais touchés par une mise à jour.

---

## Développement local (facultatif)

Seulement si tu veux modifier le code sur ton ordinateur (Node.js 22 nécessaire) :

```bash
npm install
npm run dev
```

Crée d'abord à la racine un fichier `.env.local` (il n'est jamais envoyé sur GitHub) :

```
VITE_SUPABASE_URL=https://abcdefghijkl.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

`npm run build` vérifie les types et construit le site dans `dist/`.

### Comment la configuration est choisie

- `src/config.ts` lit `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`, fournies par le déploiement (variables GitHub) ou par `.env.local`.
- Sans ces variables, seul le dépôt de l'auteur retombe sur son propre projet Supabase ; une copie affiche « Projet Supabase non configuré » plutôt que de se connecter à la base de quelqu'un d'autre.
- `vite.config.ts` prend le chemin du site dans `BASE_PATH`, que `.github/workflows/deploy.yml` calcule à partir du nom du dépôt.

### Refaire les captures du README

`scripts/screenshots/` génère les images de `docs/screenshots/` à partir de fausses données (`demo-data.mjs`), sans toucher à aucune base : le mode d'emploi est en tête de `shoot.mjs`.
