import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { FirebaseAuthentication } from '@capacitor-firebase/authentication'
import { GoogleAuthProvider, signInWithCredential, signInWithPopup, type Auth, type User } from 'firebase/auth'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { AlertCircle, Download } from 'lucide-react'
import { auth, db, googleProvider, isFirebaseConfigured } from '../firebase'
import { ADMIN_EMAIL, APP_VERSION, type Teacher } from '../types'
import { Logo } from './Logo'
import { sfx } from '../lib/sound'
import { signInFailure } from '../lib/errors'
import { isRunningInApp } from '../lib/isInApp'

// Google sign-in, the same verified account on every platform.
// - Inside the Android app: the native Google account sheet opens INSIDE
//   the app (Android Credential Manager) — never an external browser.
//   The native sign-in only proves who the teacher is; its token is then
//   handed to the web sign-in below, so the whole app (data, rules, the
//   signed-in session) works exactly as on the website.
// - On the website: the usual Google popup.
//
// The classic Google sign-in screen goes FIRST: it opens the account
// picker immediately on almost every phone, even one with no Google
// account set up for Credential Manager. If it fails or hangs, the
// Credential Manager sheet is tried next. A stage message is shown the
// whole time, so the button never looks dead, and a failed sign-in
// always ends with a clear message — never silence.
//
// DIAGNOSTIC (temporary, v1.0.4): the real native errors are KEPT and
// shown in a small details line under the sign-in error, so the exact
// failure can be reported instead of guessed. Remove the details line
// once the cause is found.
async function nativeIdToken(onStage: (stage: string) => void): Promise<string> {
  const timeout = (ms: number) =>
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('sign-in timeout')), ms)
    )
  let classicError: unknown
  try {
    onStage('جارٍ فتح حسابات جوجل…')
    const classic = await Promise.race([
      FirebaseAuthentication.signInWithGoogle({ useCredentialManager: false }),
      timeout(60_000),
    ])
    if (classic.credential?.idToken) return classic.credential.idToken
  } catch (err) {
    classicError = err
    // Fall through to the Credential Manager sheet.
  }
  let cmError: unknown
  try {
    onStage('جارٍ تجربة طريقة دخول أخرى…')
    const native = await Promise.race([
      FirebaseAuthentication.signInWithGoogle(),
      timeout(25_000),
    ])
    if (native.credential?.idToken) return native.credential.idToken
  } catch (err) {
    cmError = err
    // Fall through to the error below.
  }
  // Keep the real failures on the thrown error: the login screen shows
  // them in the diagnostic line instead of swallowing them.
  const err = new Error('native sign-in failed') as Error & { classicError?: unknown; cmError?: unknown }
  err.classicError = classicError
  err.cmError = cmError
  throw err
}

async function signInWithGoogle(auth: Auth, onStage: (stage: string) => void): Promise<User> {
  if (Capacitor.isNativePlatform()) {
    const idToken = await nativeIdToken(onStage)
    const result = await signInWithCredential(auth, GoogleAuthProvider.credential(idToken))
    return result.user
  }
  const result = await signInWithPopup(auth, googleProvider)
  return result.user
}

// A calm, minimal sign-in page: a welcome, and the Google button.
// Nothing else — no instructions, no lists.
export function LoginScreen({ onSignedIn, onShowDownload }: { onSignedIn: (teacher: Teacher) => void; onShowDownload?: () => void }) {
  const [error, setError] = useState('')
  // The raw code behind the failure, shown so a phone failure can be
  // reported exactly (SHA-1 rejection looks different from no internet).
  const [errorDetail, setErrorDetail] = useState('')
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState('جارٍ تسجيل الدخول…')

  async function handleGoogle() {
    if (!auth || !db) {
      setError('التطبيق قيد التجهيز حالياً، حاول لاحقاً.')
      setErrorDetail('')
      return
    }
    setBusy(true)
    setError('')
    setErrorDetail('')
    setStage('جارٍ تسجيل الدخول…')
    let lastStage = 'جارٍ تسجيل الدخول…'
    const onStage = (s: string) => { lastStage = s; setStage(s) }
    try {
      const user = await signInWithGoogle(auth, onStage)
      // The email comes from the VERIFIED Google profile — never from a typed field.
      const email = (user.email || '').toLowerCase()
      const isAdmin = email === ADMIN_EMAIL
      const teacher: Teacher = {
        id: user.uid,
        uid: user.uid,
        name: user.displayName || 'معلم سبيل',
        email,
        photoURL: user.photoURL,
        role: isAdmin ? 'admin' : 'teacher',
        status: isAdmin ? 'approved' : 'pending',
        createdAt: Date.now(),
      }
      // Create the teacher doc if it does not exist yet; never overwrite an
      // existing status/role (so a rejected teacher cannot reset themselves).
      const snap = await getDoc(doc(db, 'teachers', user.uid))
      if (!snap.exists()) {
        await setDoc(doc(db, 'teachers', user.uid), teacher)
      } else {
        const existing = snap.data() as Teacher
        onSignedIn({ ...existing, id: user.uid })
        sfx.save()
        return
      }
      sfx.fanfare()
      onSignedIn(teacher)
    } catch (e) {
      console.error(e)
      const failure = signInFailure(e)
      setError(failure.message)
      setErrorDetail(failure.detail)
      sfx.error()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-10 bg-sky-50 dark:bg-slate-950 overflow-hidden">
      {/* Soft light, drawn as gradients rather than blurred shapes: a `blur-3xl`
          filter is expensive to paint on a phone's GPU. */}
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(186,230,253,0.8),transparent_70%)] dark:bg-[radial-gradient(circle,rgba(12,74,110,0.55),transparent_70%)]" />
      <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(254,243,199,0.9),transparent_70%)] dark:bg-[radial-gradient(circle,rgba(120,53,15,0.4),transparent_70%)]" />
      <div className="relative w-full max-w-md rounded-[2rem] bg-white/95 dark:bg-slate-900/95 p-8 sm:p-10 shadow-xl shadow-sky-900/5 ring-1 ring-sky-100 dark:ring-slate-800 animate-fade-up text-center">
        <div className="flex justify-center">
          <div className="animate-soft-pulse rounded-full">
            <Logo size={96} />
          </div>
        </div>
        <h1 className="mt-7 text-3xl font-bold text-slate-800 dark:text-slate-100">أهلاً بك</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">سجّل دخولك بحساب جوجل للمتابعة</p>

        {error && (
          <div className="mt-6 rounded-2xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-300 p-3.5 animate-fade-up text-right">
            <p className="text-sm flex items-start gap-2">
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </p>
            {errorDetail && (
              <p
                dir="ltr"
                className="mt-2 text-[11px] leading-5 text-rose-500/80 dark:text-rose-300/80 font-mono text-left break-words select-all"
              >
                {errorDetail}
              </p>
            )}
          </div>
        )}

        <button
          onClick={handleGoogle}
          disabled={busy || !isFirebaseConfigured}
          className="mt-8 w-full rounded-2xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white font-bold py-3.5 px-4 transition-all duration-200 active:scale-[0.98] shadow-lg shadow-sky-500/25 hover:shadow-xl hover:shadow-sky-500/25 flex items-center justify-center gap-3"
        >
          {busy ? (
            <span aria-hidden className="h-5 w-5 animate-spin rounded-full border-2 border-white/35 border-t-white" />
          ) : (
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-sky-600 font-bold text-sm">G</span>
          )}
          {busy ? stage : 'المتابعة بحساب جوجل'}
        </button>

        <p className="mt-8 text-xs text-slate-400">Sabeel Class · أكاديمية سبيل · الإصدار {APP_VERSION}</p>

        {!isRunningInApp() && onShowDownload && (
          <button onClick={onShowDownload} className="mt-4 w-full rounded-2xl bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 font-bold py-3 text-sm flex items-center justify-center gap-2 transition active:scale-[0.98]">
            <Download size={16} /> تحميل تطبيق أندرويد
          </button>
        )}
      </div>
    </div>
  )
}
