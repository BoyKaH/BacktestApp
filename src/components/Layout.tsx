import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessions } from '../lib/activeSession'

type Theme = 'auto' | 'light' | 'dark'
const THEME_KEY = 'backtest:theme'
const THEME_LABEL: Record<Theme, string> = { auto: 'Auto', light: 'Clair', dark: 'Sombre' }
const NEXT: Record<Theme, Theme> = { auto: 'light', light: 'dark', dark: 'auto' }

function readTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY)
    return t === 'light' || t === 'dark' ? t : 'auto'
  } catch { return 'auto' }
}

function applyTheme(t: Theme) {
  const root = document.documentElement
  if (t === 'auto') delete root.dataset.theme
  else root.dataset.theme = t
  try {
    if (t === 'auto') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, t)
  } catch { /* stockage indisponible : le thème reste pour cette visite */ }
}

export function Layout() {
  const { sessions, activeId, setActiveId } = useSessions()
  const open = sessions.filter(s => !s.archived || s.id === activeId)
  const [theme, setTheme] = useState<Theme>(readTheme)

  function cycleTheme() {
    const next = NEXT[theme]
    applyTheme(next)
    setTheme(next)
  }

  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">BacktestApp</span>
        <nav aria-label="Navigation principale">
          <NavLink to="/saisie">Saisie</NavLink>
          <NavLink to="/dashboard">Dashboard</NavLink>
          <NavLink to="/analyse">Analyse</NavLink>
          <NavLink to="/sessions">Sessions</NavLink>
          <NavLink to="/colonnes">Colonnes</NavLink>
        </nav>
        <div className="topbar-right">
          <label className="session-picker">
            <span className="muted">Session active</span>
            <select value={activeId ?? ''} onChange={e => setActiveId(e.target.value || null)}>
              {open.length === 0 && <option value="">Aucune session</option>}
              {open.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <button type="button" onClick={cycleTheme} aria-label={`Thème : ${THEME_LABEL[theme]}. Passer à ${THEME_LABEL[NEXT[theme]]}`}>
            Thème : {THEME_LABEL[theme]}
          </button>
          <button type="button" onClick={() => supabase.auth.signOut()}>Déconnexion</button>
        </div>
      </header>
      <main><Outlet /></main>
    </div>
  )
}
