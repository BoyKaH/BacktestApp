import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base = nom du dépôt, pour GitHub Pages (https://boykah.github.io/BacktestApp/)
export default defineConfig({
  base: '/BacktestApp/',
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
