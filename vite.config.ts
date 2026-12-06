import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base = nom du dépôt, pour GitHub Pages (https://boykah.github.io/BacktestApp/)
export default defineConfig({
  base: '/BacktestApp/',
  plugins: [react()],
})
