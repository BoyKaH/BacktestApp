import { useSyncExternalStore } from 'react'

/** Vrai tant que la fenêtre répond à la requête CSS donnée. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    notify => { const m = window.matchMedia(query); m.addEventListener('change', notify); return () => m.removeEventListener('change', notify) },
    () => window.matchMedia(query).matches,
  )
}

// Même requête que la mise en page téléphone d'index.css.
export const PHONE = '(max-width: 720px), (max-height: 500px) and (pointer: coarse)'
export const isTouch = () => window.matchMedia('(pointer: coarse)').matches
