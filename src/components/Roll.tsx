// Compteur à rouleaux : chaque chiffre est une bande 0–9 qui roule jusqu'à sa valeur.
// Les autres caractères (signe, virgule, unité) changent sans rouler.
// Le texte réel reste lisible par les lecteurs d'écran ; les bandes sont décoratives.
import type { CSSProperties } from 'react'

const DIGITS = '0123456789'

export function Roll({ value, className }: { value: string; className?: string }) {
  const chars = [...value]
  return (
    <span className={'roll' + (className ? ' ' + className : '')}>
      <span className="sr-only">{value}</span>
      <span className="roll-face" aria-hidden="true">
        {chars.map((c, i) => {
          // clé comptée depuis la droite : les unités restent les unités quand la longueur change
          const key = chars.length - i
          if (!DIGITS.includes(c)) return <span key={key + c} className="roll-ch">{c === ' ' ? ' ' : c}</span>
          return (
            <span key={key} className="roll-d" style={{ '--d': Number(c), '--i': chars.length - 1 - i } as CSSProperties}>
              <span className="roll-ph">{c}</span>
              <span className="roll-strip">{DIGITS.split('').map(d => <span key={d}>{d}</span>)}</span>
            </span>
          )
        })}
      </span>
    </span>
  )
}
