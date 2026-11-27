import { useEffect, useState } from 'react'
import { ArrowRight, Check, Download, Smartphone } from 'lucide-react'
import { APP_VERSION } from '../types'

// The app download page. It is only reachable from the browser — inside
// the app itself (APK / installed PWA) this view is never shown.
export function DownloadTab({ onBack }: { onBack: () => void }) {
  const [apkReady, setApkReady] = useState<boolean | null>(null)
  const [apkSize, setApkSize] = useState('')

  useEffect(() => {
    let alive = true
    fetch('/sabeel-class.apk', { method: 'HEAD', cache: 'no-store' })
      .then((r) => {
        if (!alive) return
        // The site serves the app page (about 1 KB) for a missing file, so
        // "OK" alone is not enough: the real APK is several megabytes.
        const len = r.headers.get('content-length')
        const size = len ? Number(len) : 0
        setApkReady(r.ok && size > 1_000_000)
        if (size > 1_000_000) setApkSize(`(${Math.round(size / 1024 / 1024)} م.ب)`)
      })
      .catch(() => {
        if (alive) setApkReady(false)
      })
    return () => {
      alive = false
    }
  }, [])

  return (
    <div className="min-h-screen bg-sky-50 dark:bg-slate-950 px-4 py-6">
      <div className="mx-auto max-w-md">
        <button onClick={onBack} className="mb-4 inline-flex items-center gap-1 rounded-full bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-semibold ring-1 ring-slate-200 dark:ring-slate-700 active:scale-95 transition">
          <ArrowRight size={16} /> رجوع
        </button>

        <div className="rounded-[2rem] bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xl shadow-sky-900/5 ring-1 ring-sky-100 dark:ring-slate-800 text-center animate-fade-up">
          <div className="flex justify-center">
            <img src="/icon-512.png" alt="Sabeel Class" className="h-24 w-24 rounded-[1.4rem] shadow-lg" />
          </div>
          <h1 className="mt-5 text-2xl font-bold text-slate-800 dark:text-slate-100">Sabeel Class</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">تطبيق معلمي أكاديمية سبيل — نقاط، حضور، تقارير ولي الأمر</p>
          <p className="mt-2 inline-block rounded-full bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300 text-xs font-bold px-3 py-1">
            الإصدار {APP_VERSION} · أندرويد
          </p>

          <div className="mt-6 space-y-2 text-right">
            {[
              'منح النقاط للطلاب فوراً — من غير انتظار',
              'تسجيل الحضور اليومي بضغطة واحدة',
              'ترتيب المتصدرين الشهري ومنصة التتويج',
              'تقارير ولي الأمر على واتساب',
            ].map((f) => (
              <p key={f} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
                <Check size={16} className="mt-0.5 shrink-0 text-emerald-500" /> {f}
              </p>
            ))}
          </div>

          {apkReady === null && (
            <p className="mt-6 rounded-2xl bg-slate-100 dark:bg-slate-800 py-3.5 text-sm font-semibold text-slate-500">جارٍ التحقق من نسخة التطبيق…</p>
          )}
          {apkReady === true && (
            <a
              href="/sabeel-class.apk"
              download="Sabeel-Class.apk"
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-bold py-3.5 px-4 transition-all duration-200 active:scale-[0.98] shadow-lg shadow-sky-500/25"
            >
              <Download size={18} /> تحميل التطبيق (APK) {apkSize}
            </a>
          )}
          {apkReady === false && (
            <p className="mt-6 rounded-2xl bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 py-3.5 px-4 text-sm font-semibold">
              نسخة التطبيق قيد التجهيز — ستتوفر للتحميل هنا قريباً.
            </p>
          )}

          <div className="mt-6 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4 text-right">
            <p className="flex items-center gap-1.5 font-bold text-sm"><Smartphone size={16} className="text-sky-500" /> طريقة التثبيت</p>
            <ol className="mt-2 list-decimal pr-5 space-y-1 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              <li>اضغط زر التحميل وحمّل ملف التطبيق.</li>
              <li>افتح الملف من التنزيلات.</li>
              <li>لو طلب "السماح بالتثبيت من مصادر غير معروفة"، فعّلها من الإعدادات.</li>
              <li>افتح التطبيق وسجّل دخولك بحساب جوجل.</li>
            </ol>
            <p className="mt-3 text-xs text-slate-400">التطبيق يحتاج اتصالاً بالإنترنت وحساب جوجل معتمد من إدارة الأكاديمية.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
