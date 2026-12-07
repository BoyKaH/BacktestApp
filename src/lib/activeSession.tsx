import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { listSessions } from './api'
import type { Session } from './types'
import { modeKey } from './mode'

interface Ctx {
  sessions: Session[]
  /** Faux tant que la première liste des sessions n'est pas arrivée. */
  loaded: boolean
  activeId: string | null
  setActiveId: (id: string | null) => void
  reload: () => Promise<void>
}

const SessionsContext = createContext<Ctx | null>(null)
const KEY = 'backtestapp.activeSession'

export function SessionsProvider({ children }: { children: ReactNode }) {
  const [sessions, setSessions] = useState<Session[]>([])
  const [loaded, setLoaded] = useState(false)
  const [activeId, setActive] = useState<string | null>(() => localStorage.getItem(modeKey(KEY)))

  const setActiveId = useCallback((id: string | null) => {
    setActive(id)
    if (id) localStorage.setItem(modeKey(KEY), id)
    else localStorage.removeItem(modeKey(KEY))
  }, [])

  const reload = useCallback(async () => {
    const s = await listSessions()
    setSessions(s)
    setLoaded(true)
    setActive(cur => (cur && s.some(x => x.id === cur) ? cur : s.find(x => !x.archived)?.id ?? null))
  }, [])

  useEffect(() => { reload().catch(console.error) }, [reload])

  return <SessionsContext.Provider value={{ sessions, loaded, activeId, setActiveId, reload }}>{children}</SessionsContext.Provider>
}

export function useSessions() {
  const ctx = useContext(SessionsContext)
  if (!ctx) throw new Error('useSessions hors du SessionsProvider')
  return ctx
}
