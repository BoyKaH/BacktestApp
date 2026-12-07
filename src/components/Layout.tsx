import { Suspense, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessions } from '../lib/activeSession'
import { MODE_LABEL, setMode, useMode, type Mode } from '../lib/mode'

type Theme = 'auto' | 'light' | 'dark'
const THEME_KEY = 'backtest:theme'
const THEME_LABEL: Record<Theme, string> = { auto: 'Auto', light: 'Clair', dark: 'Sombre' }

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

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Fond de l'onglet actif : un seul élément qui glisse d'un onglet à l'autre
// quand on change de page, pour garder le lien entre la page quittée et la nouvelle.
function useNavPuck() {
  const navRef = useRef<HTMLElement>(null)
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number; anim: boolean } | null>(null)
  const [live, setLive] = useState(false)
  const { pathname } = useLocation()

  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return
    // anim : glisse seulement quand on change de page ; un simple re-mesurage
    // (fenêtre redimensionnée, menu qui passe sur deux lignes) recale sans glisser.
    const measure = (anim: boolean) => {
      const a = nav.querySelector<HTMLElement>('a.active')
      setBox(a ? { x: a.offsetLeft, y: a.offsetTop, w: a.offsetWidth, h: a.offsetHeight, anim } : null)
    }
    measure(true)
    let last = `${nav.offsetWidth}x${nav.offsetHeight}`
    const ro = new ResizeObserver(() => {
      const now = `${nav.offsetWidth}x${nav.offsetHeight}`
      if (now === last) return
      last = now
      measure(false)
    })
    ro.observe(nav)
    return () => ro.disconnect()
  }, [pathname])

  // Première pose sans transition, puis le fond glisse aux navigations suivantes.
  useLayoutEffect(() => {
    if (!box || live) return
    const id = requestAnimationFrame(() => setLive(true))
    return () => cancelAnimationFrame(id)
  }, [box, live])

  return { navRef, box, live }
}

export function Layout() {
  const { sessions, activeId, setActiveId } = useSessions()
  const mode = useMode()
  const open = sessions.filter(s => !s.archived || s.id === activeId)
  const [theme, setTheme] = useState<Theme>(readTheme)
  const themeRef = useRef(theme)
  const { navRef, box, live } = useNavPuck()

  function chooseTheme(next: Theme) {
    if (next === themeRef.current) return
    themeRef.current = next
    // flushSync : le DOM doit avoir changé quand le navigateur prend l'image d'arrivée du fondu.
    const swap = () => { applyTheme(next); flushSync(() => setTheme(next)) }
    // Fondu entre les deux thèmes quand le navigateur sait le faire.
    if ('startViewTransition' in document && document.visibilityState === 'visible' && !reducedMotion()) {
      document.startViewTransition(swap).finished.catch(() => { /* fondu interrompu par un clic rapide : le thème est déjà appliqué */ })
    } else swap()
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand-wrap">
          <span className="brand">BacktestApp</span>
          <div className="seg mode-seg" role="group" aria-label="Carnet">
            {(Object.keys(MODE_LABEL) as Mode[]).map(m => (
              <button key={m} type="button" className={mode === m ? 'on' : ''} aria-pressed={mode === m} onClick={() => setMode(m)}>{MODE_LABEL[m]}</button>
            ))}
          </div>
        </div>
        <nav aria-label="Navigation principale" ref={navRef} className={box ? 'has-puck' : undefined}>
          {box && <span className={'nav-puck' + (live && box.anim ? ' live' : '')} aria-hidden="true"
            style={{ width: box.w, height: box.h, transform: `translate(${box.x}px, ${box.y}px)` }} />}
          <NavLink to="/saisie">Saisie</NavLink>
          <NavLink to="/dashboard">Dashboard</NavLink>
          {mode === 'backtest' && <NavLink to="/analyse">Analyse</NavLink>}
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
          <div className="seg theme-seg" role="group" aria-label="Thème">
            {(Object.keys(THEME_LABEL) as Theme[]).map(t => (
              <button key={t} type="button" className={theme === t ? 'on' : ''} aria-pressed={theme === t} onClick={() => chooseTheme(t)}>{THEME_LABEL[t]}</button>
            ))}
          </div>
          <button type="button" className="quiet logout" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
        </div>
      </header>
      <main><Suspense fallback={<div className="page" aria-busy="true" />}><Outlet /></Suspense></main>
    </div>
  )
}
