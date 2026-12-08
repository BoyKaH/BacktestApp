import { execSync } from 'node:child_process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Propriétaire du dépôt GitHub : fourni par le déploiement, sinon lu dans le
// remote git en local. Sert à src/config.ts pour choisir le projet Supabase.
function ownerFromGit(): string {
  try {
    const url = execSync('git remote get-url origin', { stdio: ['ignore', 'pipe', 'ignore'] }).toString()
    return url.match(/github\.com[/:]([^/]+)\//)?.[1] ?? ''
  } catch {
    return ''
  }
}
process.env.VITE_GITHUB_OWNER ||= ownerFromGit()

// base = /nom-du-dépôt/ pour GitHub Pages (https://<pseudo>.github.io/<dépôt>/).
// Le déploiement le calcule tout seul à partir du nom du dépôt (BASE_PATH).
export default defineConfig({
  base: process.env.BASE_PATH || '/TradingBook/',
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // Les bibliothèques changent rarement : à part, elles restent en cache
        // d'un déploiement à l'autre et seul le code de l'app est retéléchargé.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules\/(react|react-dom|scheduler|react-router)\// },
            { name: 'supabase', test: /node_modules\/(@supabase|iceberg-js|tslib)\// },
          ],
        },
      },
    },
  },
})
