// Friendly, human error messages — in Arabic only.
// The user must NEVER see code, error codes, or technical instructions:
// every failure is translated here into a plain sentence.
import { sfx } from './sound'

export function friendlyError(e: unknown): string {
  const code = (e as { code?: string } | null)?.code ?? ''
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'أُغلقت نافذة تسجيل الدخول قبل إكمالها، جرّب مرة أخرى.'
    case 'auth/cancelled-popup-request':
      return 'تم إلغاء محاولة الدخول، جرّب مرة أخرى.'
    case 'auth/invalid-credential':
      return 'بيانات الدخول غير صالحة، جرّب مرة أخرى أو تواصل مع إدارة الأكاديمية.'
    case 'auth/popup-blocked':
      return 'المتصفح منع نافذة الدخول، حاول مرة أخرى.'
    case 'auth/unauthorized-domain':
      return 'تسجيل الدخول غير متاح من هذا الرابط حالياً، جرّب لاحقاً أو تواصل مع إدارة الأكاديمية.'
    case 'auth/operation-not-allowed':
      return 'تسجيل الدخول بحساب جوجل غير مفعّل حالياً، تواصل مع إدارة الأكاديمية.'
    case 'auth/network-request-failed':
      return 'لا يوجد اتصال بالإنترنت، تحقق من الاتصال وحاول مرة أخرى.'
    case 'auth/too-many-requests':
      return 'محاولات كثيرة في وقت قصير، انتظر قليلاً ثم حاول مجدداً.'
    case 'auth/user-disabled':
      return 'هذا الحساب موقوف حالياً، تواصل مع إدارة الأكاديمية.'
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'بيانات الدخول غير صحيحة، تحقق وحاول مرة أخرى.'
    case 'permission-denied':
      return 'ليس لديك صلاحية لتنفيذ هذا الإجراء.'
    case 'unauthenticated':
      return 'انتهت جلستك، سجّل الدخول مرة أخرى.'
    case 'unavailable':
    case 'deadline-exceeded':
      return 'الخدمة غير متاحة حالياً، حاول بعد قليل.'
    default:
      return 'حدث خطأ غير متوقع، حاول مرة أخرى.'
  }
}

/** Show a friendly toast for a failure. Never shows raw error text. */
export function notifyError(e: unknown) {
  const message = typeof e === 'string' ? e : friendlyError(e)
  window.dispatchEvent(new CustomEvent('sabeel-notice', { detail: { message } }))
  sfx.error()
}

/**
 * Run an async action; on failure show a friendly toast and swallow the
 * error (the UI stays usable). Returns undefined on failure.
 */
export async function safe<T>(fn: () => Promise<T>): Promise<T | undefined> {
  try {
    return await fn()
  } catch (e) {
    notifyError(e)
    return undefined
  }
}
