import { NavLink, Outlet } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessions } from '../lib/activeSession'

export function Layout() {
  const { sessions, activeId, setActiveId } = useSessions()
  const open = sessions.filter(s => !s.archived || s.id === activeId)
  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">BacktestApp</span>
        <nav>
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
          <button className="ghost" onClick={() => supabase.auth.signOut()}>Déconnexion</button>
        </div>
      </header>
      <main><Outlet /></main>
    </div>
  )
}
