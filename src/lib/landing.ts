// Le trade qui se pose : une fiche quitte le bouton d'enregistrement et se pose
// sur sa ligne du tableau (ou, si la ligne est hors de vue, sur le n° d'observation).
// Purement décoratif : le trade est déjà enregistré, le focus est déjà rendu au formulaire.

export interface Slip { no: number; direction: string; outcome: string; label?: string; r: string | null; tone: string }

const TOPBAR = 56

function inView(el: Element | null) {
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.top >= TOPBAR && r.bottom <= window.innerHeight ? r : null
}

function span(cls: string, text: string) {
  const s = document.createElement('span')
  s.className = cls
  s.textContent = text
  return s
}

export function flySlip(slip: Slip, from: DOMRect, row: Element | null, counter: Element | null) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (typeof Element.prototype.animate !== 'function') return

  const el = document.createElement('div')
  el.className = 'slip'
  el.setAttribute('aria-hidden', 'true')
  el.append(
    span('slip-no', `n° ${slip.no}`),
    span('slip-dir', slip.direction),
    span('slip-tag tag-' + slip.outcome.replace(/\s/g, ''), slip.label ?? slip.outcome),
  )
  if (slip.r) el.append(span('slip-r ' + slip.tone, slip.r))
  document.body.append(el)

  const w = el.offsetWidth, h = el.offsetHeight
  const x0 = from.left + (from.width - w) / 2
  const y0 = from.top + (from.height - h) / 2

  const rowRect = inView(row)
  const counterRect = rowRect ? null : inView(counter)
  let x1 = x0, y1 = y0 - 28, k = 1
  if (rowRect) {
    k = Math.min(1, rowRect.height / h)
    x1 = rowRect.left + 8
    y1 = rowRect.top + (rowRect.height - h * k) / 2
  } else if (counterRect) {
    k = 0.5
    x1 = counterRect.left + (counterRect.width - w * k) / 2
    y1 = counterRect.top + (counterRect.height - h * k) / 2
  }

  const at = (x: number, y: number, s: number, rot: number) => `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${s})`
  const anim = el.animate([
    { transform: at(x0, y0 + 10, 0.96, 0), opacity: 0, easing: 'cubic-bezier(.2, .8, .2, 1)' },
    { transform: at(x0, y0 - 4, 1.02, -1.2), opacity: 1, offset: 0.2, easing: 'cubic-bezier(.16, 1, .3, 1)' },
    { transform: at(x1, y1, k, 0), opacity: 1, offset: 0.84, easing: 'ease-out' },
    { transform: at(x1, y1, k, 0), opacity: 0 },
  ], { duration: rowRect || counterRect ? 680 : 520, fill: 'forwards' })
  anim.finished.catch(() => {}).finally(() => el.remove())
}
