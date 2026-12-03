import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { unlockAudio } from './lib/sound'

// Unlock Web Audio on the first touch/click (browser autoplay policy).
window.addEventListener('pointerdown', unlockAudio, { once: true })

// Any tap answers with a soft ring from the exact point pressed: it reads as a
// screen changing under the finger, on top of each button's own press state.
// Text fields are skipped, and so is anyone who asked for less motion.
const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)')
window.addEventListener('pointerdown', (e) => {
  if (calm?.matches) return
  try {
    const el = e.target as HTMLElement | null
    if (el?.closest?.('input, textarea, select')) return
    const ring = document.createElement('span')
    ring.className = 'tap-ripple'
    ring.style.left = `${e.clientX}px`
    ring.style.top = `${e.clientY}px`
    document.body.appendChild(ring)
    window.setTimeout(() => ring.remove(), 700)
  } catch {
    /* decorating a tap must never break it */
  }
}, { passive: true })

// PWA: register the service worker (safe to skip if it fails).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* offline use is optional */ })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
