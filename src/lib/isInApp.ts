// True when the web app runs inside the native app shell (the Capacitor
// APK), an installed PWA, or with ?app=1 — in those cases the user already
// has the app, so the download page must not appear.
export function isRunningInApp(): boolean {
  try {
    const params = new URLSearchParams(window.location.search)
    if (params.get('app') === '1') return true
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
    if (cap?.isNativePlatform?.()) return true
    if (window.matchMedia?.('(display-mode: standalone)').matches) return true
    if ((navigator as unknown as { standalone?: boolean }).standalone) return true
    return false
  } catch {
    return false
  }
}
