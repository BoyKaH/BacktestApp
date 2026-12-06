import { useEffect, useState } from 'react'
import type { Session as AuthSession } from '@supabase/supabase-js'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { isConfigured, supabase } from './lib/supabase'
import { SessionsProvider } from './lib/activeSession'
import { Auth } from './components/Auth'
import { Layout } from './components/Layout'
import { SessionsPage } from './pages/Sessions'
import { FieldsPage } from './pages/Fields'
import { SaisiePage } from './pages/Saisie'
import { DashboardPage } from './pages/Dashboard'
import { AnalysePage } from './pages/Analyse'

export default function App() {
  const [auth, setAuth] = useState<AuthSession | null | undefined>(undefined)

  useEffect(() => {
    if (!isConfigured) return
    supabase.auth.getSession().then(({ data }) => setAuth(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setAuth(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!isConfigured) {
    return <div className="auth"><div className="card auth-card"><h1>BacktestApp</h1><p className="muted">Renseigne l'URL et la clé publique Supabase dans <code>src/config.ts</code>.</p></div></div>
  }
  if (auth === undefined) return null
  if (!auth) return <Auth />

  return (
    <SessionsProvider key={auth.user.id}>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/saisie" element={<SaisiePage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/analyse" element={<AnalysePage />} />
            <Route path="/sessions" element={<SessionsPage />} />
            <Route path="/colonnes" element={<FieldsPage />} />
            <Route path="*" element={<Navigate to="/saisie" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </SessionsProvider>
  )
}
