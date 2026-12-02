import { Capacitor } from '@capacitor/core'

// A daily "record today's attendance" nudge, on the phone only: the browser
// copy has no scheduler, and the site is not where a lesson starts.
const KEY = 'sabeel-daily-reminder'
const NOTIFICATION_ID = 771
const HOUR = 16
const MINUTE = 30

export function canRemind(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
  } catch {
    return false
  }
}

export function reminderOn(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

/** Turn the daily reminder on or off. Returns the state that actually stuck. */
export async function setReminder(on: boolean): Promise<boolean> {
  if (!canRemind()) return false
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    if (!on) {
      await LocalNotifications.cancel({ notifications: [{ id: NOTIFICATION_ID }] })
      localStorage.setItem(KEY, '0')
      return false
    }
    const permission = await LocalNotifications.requestPermissions()
    if (permission.display !== 'granted') {
      localStorage.setItem(KEY, '0')
      return false
    }
    await LocalNotifications.schedule({
      notifications: [{
        id: NOTIFICATION_ID,
        title: 'سبيل — تذكير الحضور',
        body: 'وقت حلقتك: افتح سبيل وسجّل حضور الطلاب قبل ما يبدأ اليوم.',
        schedule: { on: { hour: HOUR, minute: MINUTE }, repeats: true, allowWhileIdle: true },
      }],
    })
    localStorage.setItem(KEY, '1')
    return true
  } catch {
    return false
  }
}
