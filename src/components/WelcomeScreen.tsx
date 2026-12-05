import { useEffect } from 'react'
import { Logo } from './Logo'

// Shown once right after signing in: a short, warm welcome, then the app.
// Tapping anywhere (or the timer) continues into the app.
export function WelcomeScreen({ name, onDone }: { name: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 2400)
    return () => clearTimeout(t)
  }, [onDone])

  return (
    <div
      className="relative min-h-screen flex flex-col items-center justify-center gap-5 bg-sky-50 dark:bg-slate-950 px-6 text-center overflow-hidden cursor-pointer"
      onClick={onDone}
    >
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(186,230,253,0.8),transparent_70%)] dark:bg-[radial-gradient(circle,rgba(12,74,110,0.55),transparent_70%)]" />
      <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(254,243,199,0.9),transparent_70%)] dark:bg-[radial-gradient(circle,rgba(120,53,15,0.4),transparent_70%)]" />
      <div className="relative animate-[float_2s_ease-in-out_infinite]">
        <Logo size={104} />
      </div>
      <div className="relative animate-fade-up">
        <p className="text-3xl font-bold text-slate-800 dark:text-slate-100">أهلاً بك يا {name}</p>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">سعيدون بوجودك معنا اليوم</p>
      </div>
      <div className="relative h-1.5 w-48 overflow-hidden rounded-full bg-sky-200/70 dark:bg-sky-900">
        <div className="h-full w-1/2 rounded-full bg-sky-500 animate-[loading_1.2s_ease-in-out_infinite]" />
      </div>
      <p className="relative text-xs text-slate-400">جارٍ تجهيز لوحتك…</p>
    </div>
  )
}
