import { ArrowDownToLine, Sparkles, X } from 'lucide-react'
import { type ApkUpdate, openApkDownload } from '../lib/appUpdate'
import { sfx } from '../lib/sound'

// The in-app "new version is ready" notice. It stays under the header until
// the update is installed or dismissed for that version.
export function UpdateBanner({ update, onDismiss }: { update: ApkUpdate; onDismiss: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-gradient-to-l from-sky-50 to-white p-3 ring-1 ring-sky-200 animate-fade-up dark:from-sky-950/60 dark:to-slate-900 dark:ring-sky-900">
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-500 text-white shadow-lg shadow-sky-500/30">
        <ArrowDownToLine size={18} />
        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-white dark:ring-slate-900" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-sm font-bold text-slate-800 dark:text-slate-100">
          تحديث جديد متاح
          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-700 dark:bg-sky-900/60 dark:text-sky-300">
            {update.versionName || `${update.versionCode}`}
          </span>
        </p>
        <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
          {update.notes || 'نسخة أحدث من التطبيق فيها آخر التحسينات.'}
        </p>
      </div>
      <button
        onClick={() => { sfx.tap(); void openApkDownload(update.url) }}
        className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-sky-500/25 transition-all duration-150 hover:bg-sky-600 active:scale-95"
      >
        <Sparkles size={14} /> تنزيل التحديث
      </button>
      <button
        onClick={onDismiss}
        aria-label="إغلاق إشعار التحديث"
        title="لاحقًا"
        className="rounded-full p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
      >
        <X size={15} />
      </button>
    </div>
  )
}
