import { lazy, useEffect, useState } from 'react'
import type { Session as AuthSession } from '@supabase/supabase-js'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { isConfigured, supabase } from './lib/supabase'
import { SessionsProvider } from './lib/activeSession'
import { Auth } from './components/Auth'
import { Layout } from './components/Layout'
import { SaisiePage } from './pages/Saisie'
import { useMode } from './lib/mode'

// La Saisie part avec le premier chargement ; les autres pages arrivent à part,
// téléchargées dès que le navigateur est au repos, avant qu'on clique dessus.
const pages = {
  dashboard: () => import('./pages/Dashboard'),
  analyse: () => import('./pages/Analyse'),
  sessions: () => import('./pages/Sessions'),
  fields: () => import('./pages/Fields'),
}
const DashboardPage = lazy(() => pages.dashboard().then(m => ({ default: m.DashboardPage })))
const AnalysePage = lazy(() => pages.analyse().then(m => ({ default: m.AnalysePage })))
const SessionsPage = lazy(() => pages.sessions().then(m => ({ default: m.SessionsPage })))
const FieldsPage = lazy(() => pages.fields().then(m => ({ default: m.FieldsPage })))

function prefetchPages() {
  const run = () => Object.values(pages).forEach(load => load().catch(() => { /* hors ligne : la page se chargera au clic */ }))
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 3000 })
  else setTimeout(run, 1500)
}

export default function App() {
  const [auth, setAuth] = useState<AuthSession | null | undefined>(undefined)
  const mode = useMode()

  useEffect(() => {
    if (!isConfigured) return
    supabase.auth.getSession().then(({ data }) => setAuth(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setAuth(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => { if (auth) prefetchPages() }, [auth])

  if (!isConfigured) {
    return <div className="auth"><div className="card auth-card"><h1>TradingBook</h1><p className="muted">Projet Supabase non configuré. Ajoute les variables <code>SUPABASE_URL</code> et <code>SUPABASE_PUBLISHABLE_KEY</code> dans les réglages de ton dépôt GitHub (Settings → Secrets and variables → Actions → Variables), puis relance le déploiement. Le README explique chaque étape.</p></div></div>
  }
  if (auth === undefined) return null
  if (!auth) return <Auth />

  return (
    // Changer de carnet remonte toute l'application : sessions, colonnes et filtres sont relus pour ce carnet.
    <SessionsProvider key={auth.user.id + ':' + mode}>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/saisie" element={<SaisiePage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            {mode === 'backtest' && <Route path="/analyse" element={<AnalysePage />} />}
            <Route path="/sessions" element={<SessionsPage />} />
            <Route path="/colonnes" element={<FieldsPage />} />
            <Route path="*" element={<Navigate to="/saisie" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </SessionsProvider>
  )
}
