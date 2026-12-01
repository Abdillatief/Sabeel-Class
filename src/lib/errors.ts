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

/**
 * The exact reason a Google sign-in failed: one plain Arabic sentence,
 * plus the raw native/browser error text. The raw text is what tells us
 * whether the phone rejects the app's signing fingerprint (SHA-1): that
 * shows up as Android's "ApiException: 10 / DEVELOPER_ERROR" or 12500.
 */
export type SignInFailure = { message: string; detail: string }

function errorText(value: unknown, depth = 0): string {
  if (value == null || depth > 2) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  const o = value as Record<string, unknown>
  return [o.code, o.errorMessage, o.message, o.error, o.reason]
    .map((part) => errorText(part, depth + 1))
    .filter(Boolean)
    .join(' · ')
}

export function signInFailure(e: unknown): SignInFailure {
  // A failed native attempt keeps BOTH sheets' real errors on the error.
  const nested = e as { classicError?: unknown; cmError?: unknown } | null
  const native = [nested?.classicError, nested?.cmError]
    .map((v) => errorText(v))
    .filter(Boolean)
    .join(' | ')
  const text = [native, errorText(e)].filter(Boolean).join(' | ')
  const lower = text.toLowerCase()
  // Enough to identify the cause, short enough to read on a phone.
  const detail = text.replace(/\s+/g, ' ').slice(0, 240)

  if (/12501|cancel|canceled|cancelled/.test(lower)) {
    return { message: 'أُلغيت عملية تسجيل الدخول قبل إكمالها، جرّب مرة أخرى.', detail }
  }
  if (/developer_error|api exception: 10\b|\b10: |\b12500\b|\b12502\b|sha-?1|audience mismatch|oauth2/.test(lower)) {
    return {
      message:
        'جوجل رفض هذا الإصدار من التطبيق: بصمة توقيع التطبيق (SHA-1) غير مسجّلة في إعدادات Firebase لمشروع التطبيق. أرسل رمز الخطأ الظاهر أدناه إلى الإدارة لتسجيل البصمة.',
      detail,
    }
  }
  if (/api key not valid|api-key-not-valid|api_key_invalid|invalid api key/.test(lower)) {
    return { message: 'مفتاح Firebase غير صالح في هذا الإصدار، ثبّت أحدث نسخة من التطبيق.', detail }
  }
  if (/network|offline|timeout|timed out|unavailable|failed to connect/.test(lower)) {
    return { message: 'تعذّر الوصول إلى جوجل، تحقّق من اتصال الإنترنت ثم حاول مرة أخرى.', detail }
  }
  // Firebase's web errors already have their own friendly wording.
  return { message: friendlyError(e), detail }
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
