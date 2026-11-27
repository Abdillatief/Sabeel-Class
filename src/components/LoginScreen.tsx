import { useState } from 'react'
import { signInWithPopup, signOut } from 'firebase/auth'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { AlertCircle } from 'lucide-react'
import { auth, db, googleProvider, isFirebaseConfigured } from '../firebase'
import { ADMIN_EMAIL, type Teacher } from '../types'
import { Logo } from './Logo'
import { sfx } from '../lib/sound'
import { friendlyError } from '../lib/errors'

export function LoginScreen({ onSignedIn }: { onSignedIn: (teacher: Teacher) => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleGoogle() {
    if (!auth || !db) {
      setError('التطبيق قيد التجهيز حالياً، حاول لاحقاً.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await signInWithPopup(auth, googleProvider)
      const user = result.user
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
      setError(friendlyError(e))
      sfx.error()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-10 bg-sky-50 dark:bg-slate-950 overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-sky-200/50 dark:bg-sky-900/30 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-amber-100/60 dark:bg-amber-900/20 blur-3xl" />
      <div className="relative w-full max-w-md rounded-3xl bg-white/90 dark:bg-slate-900/90 backdrop-blur p-8 shadow-xl shadow-sky-900/5 ring-1 ring-sky-100 dark:ring-slate-800 animate-fade-up">
        <div className="flex flex-col items-center text-center">
          <div className="animate-soft-pulse rounded-full">
            <Logo size={88} />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-800 dark:text-slate-100">Sabeel Class</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">نظام سبيل لإدارة الحلقات — نقاط، حضور، تقارير ولي الأمر</p>
        </div>

        <div className="mt-8 space-y-3 text-sm text-slate-600 dark:text-slate-300">
          <p>• سجّل بحساب جوجل الخاص بك كمعلم.</p>
          <p>• حساب الأدمن (<span className="font-semibold" dir="ltr">{ADMIN_EMAIL}</span>) يوافق على طلبات المعلمين أولاً.</p>
          <p>• كل معلم يرى طلابه وفصوله فقط.</p>
        </div>

        {error && (
          <p className="mt-4 rounded-2xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-300 text-sm p-3.5 flex items-start gap-2 animate-fade-up">
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </p>
        )}

        <button
          onClick={handleGoogle}
          disabled={busy || !isFirebaseConfigured}
          className="mt-6 w-full rounded-2xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white font-bold py-3.5 px-4 transition-all duration-200 active:scale-[0.98] shadow-lg shadow-sky-500/25 hover:shadow-xl hover:shadow-sky-500/25 flex items-center justify-center gap-3"
        >
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-sky-600 font-bold text-sm">G</span>
          {busy ? 'جارٍ تسجيل الدخول…' : 'المتابعة بحساب جوجل'}
        </button>
        <p className="mt-4 text-center text-xs text-slate-400">بالدخول أنت توافق على أن بيانات طلابك تظهر لك وحدك وللأدمن فقط.</p>
        <button
          onClick={() => { if (auth) void signOut(auth) }}
          className="mt-2 w-full text-center text-xs text-slate-400 underline"
        >
          تبديل حساب جوجل على هذا الجهاز
        </button>
      </div>
    </div>
  )
}
