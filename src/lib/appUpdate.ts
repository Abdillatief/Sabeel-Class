import { Capacitor } from '@capacitor/core'
import { APP_VERSION_CODE } from '../types'
import { isRunningInApp } from './isInApp'

const SITE = 'https://sabeel-class.pages.dev'

export type ApkUpdate = {
  versionCode: number
  versionName: string
  url: string
  notes?: string
}

// public/apk-version.json ships with the site and is the only place the
// "newer APK available" answer comes from. The native shell runs from the
// bundled assets, so it has to ask the live site; the browser copy can use
// its own origin.
// Only the Android app shells out to an APK, so only it has an update to
// offer: in a browser the same files are already the newest thing the site
// serves, and the notice there was a false alarm.
function isAndroidApp(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
  } catch {
    return false
  }
}

export async function checkForApkUpdate(): Promise<ApkUpdate | null> {
  if (!isAndroidApp()) return null
  const base = isRunningInApp() ? SITE : ''
  try {
    const res = await fetch(`${base}/apk-version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return null
    const data = (await res.json()) as Partial<ApkUpdate>
    if (typeof data.versionCode !== 'number' || data.versionCode <= APP_VERSION_CODE) return null
    return {
      versionCode: data.versionCode,
      versionName: data.versionName || '',
      url: data.url || `${SITE}/sabeel-class.apk`,
      notes: data.notes,
    }
  } catch {
    return null
  }
}

// Inside the APK the download has to leave the WebView: a plain navigation
// to an .apk would be swallowed by it, so the system browser handles it.
export async function openApkDownload(url: string) {
  if (isRunningInApp()) {
    try {
      const { Browser } = await import('@capacitor/browser')
      await Browser.open({ url })
      return
    } catch {
      /* fall through to a normal tab */
    }
  }
  window.open(url, '_blank', 'noopener')
}
