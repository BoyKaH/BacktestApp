// Connexion au projet Supabase.
//
// Si tu installes TradingBook pour toi : ne modifie pas ce fichier.
// Renseigne SUPABASE_URL et SUPABASE_PUBLISHABLE_KEY dans les variables de ton
// dépôt GitHub (voir README.md, étape 5). Le déploiement les injecte au build.
// En local (npm run dev), mets-les dans un fichier .env.local (voir README.md).
//
// Ces deux valeurs sont publiques par nature : les données sont protégées
// par la connexion et les règles RLS de supabase/schema.sql.

const env = import.meta.env

// Projet Supabase de l'auteur. Utilisé uniquement pour son propre dépôt
// (ou en local chez lui), jamais pour une copie appartenant à quelqu'un d'autre.
const AUTEUR = {
  githubOwner: 'boykah',
  url: 'https://zmmvqoxwkkkaxkeryuho.supabase.co',
  key: 'sb_publishable_mcLcbqRVoYy1JJVPBtUz0Q_4tycW1iX',
}

const owner = (env.VITE_GITHUB_OWNER ?? '').toLowerCase()
const isAuthorBuild = owner === '' || owner === AUTEUR.githubOwner

export const SUPABASE_URL: string =
  env.VITE_SUPABASE_URL || (isAuthorBuild ? AUTEUR.url : 'https://REMPLACER.supabase.co')
export const SUPABASE_PUBLISHABLE_KEY: string =
  env.VITE_SUPABASE_PUBLISHABLE_KEY || (isAuthorBuild ? AUTEUR.key : 'REMPLACER')
