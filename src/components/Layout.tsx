import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessions } from '../lib/activeSession'
import { MODE_LABEL, setMode, useMode, type Mode } from '../lib/mode'
import { GearIcon } from './Icons'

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

// Réglages rares (thème, déconnexion) rangés derrière un seul bouton : la barre tient sur une ligne.
function SettingsMenu({ theme, onTheme }: { theme: Theme; onTheme: (t: Theme) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }
    const onDown = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('focusin', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('focusin', onDown)
    }
  }, [open])

  return (
    <div className="settings" ref={box}>
      <button ref={btn} type="button" className="settings-btn" aria-label="Réglages : thème et déconnexion" title="Réglages" aria-expanded={open} onClick={() => setOpen(!open)}>
        <GearIcon />
      </button>
      {open && (
        <div className="settings-pop">
          <span className="settings-label" id="theme-label">Thème</span>
          <div className="seg theme-seg" role="group" aria-labelledby="theme-label">
            {(Object.keys(THEME_LABEL) as Theme[]).map(t => (
              <button key={t} type="button" className={theme === t ? 'on' : ''} aria-pressed={theme === t} onClick={() => onTheme(t)}>{THEME_LABEL[t]}</button>
            ))}
          </div>
          <button type="button" className="logout" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
        </div>
      )}
    </div>
  )
}

export function Layout() {
  const { sessions, activeId, setActiveId, loaded, error, reload } = useSessions()
  // La hauteur réelle de la barre sert aux panneaux collants, même si elle passe sur deux lignes.
  const bar = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = bar.current
    if (!el) return
    const set = () => document.documentElement.style.setProperty('--topbar-h', el.offsetHeight + 'px')
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const mode = useMode()
  const open = sessions.filter(s => !s.archived || s.id === activeId)
  const [theme, setTheme] = useState<Theme>(readTheme)
  const themeRef = useRef(theme)
  const { navRef, box, live } = useNavPuck()
  // Une nouvelle page commence en haut.
  const { pathname } = useLocation()
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [pathname])

  // La barre d'état du téléphone prend la couleur de la coque (carnet et thème).
  useEffect(() => {
    const dark = window.matchMedia('(prefers-color-scheme: dark)')
    const paint = () => document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--ink').trim())
    paint()
    dark.addEventListener('change', paint)
    return () => dark.removeEventListener('change', paint)
  }, [mode, theme])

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
      <header className="topbar" ref={bar}>
        <div className="brand-wrap">
          <span className="brand">TradingBook</span>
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
            <select value={activeId ?? ''} title={open.find(s => s.id === activeId)?.name} onChange={e => setActiveId(e.target.value || null)}>
              {open.length === 0 && <option value="">{error ? 'Sessions indisponibles' : loaded ? 'Aucune session' : '…'}</option>}
              {open.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <SettingsMenu theme={theme} onTheme={chooseTheme} />
        </div>
      </header>
      {error && <p className="error shell-error" role="alert">{error} <button type="button" className="link" onClick={() => { reload().catch(() => { /* le message reste affiché */ }) }}>Réessayer</button></p>}
      <main><Suspense fallback={<div className="page" aria-busy="true" />}><Outlet /></Suspense></main>
    </div>
  )
}
