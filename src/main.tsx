import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { unlockAudio } from './lib/sound'

// Unlock Web Audio on the first touch/click (browser autoplay policy).
window.addEventListener('pointerdown', unlockAudio, { once: true })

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
