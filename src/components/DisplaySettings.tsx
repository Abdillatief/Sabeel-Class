import { Image, LayoutGrid, X } from 'lucide-react'
import type { DisplayPrefs } from '../lib/prefs'
import { sfx } from '../lib/sound'

// Display options for the board. Applied instantly, saved on this device.
export function DisplaySettings({ prefs, onChange, onClose }: { prefs: DisplayPrefs; onChange: (p: Partial<DisplayPrefs>) => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        dir="rtl"
        className="w-full max-w-md overflow-hidden rounded-t-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl animate-sheet-in"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">إعدادات العرض</h2>
          <button onClick={onClose} aria-label="إغلاق" className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X size={16} /></button>
        </div>

        <div className="max-h-[70vh] space-y-5 overflow-y-auto px-4 py-4">
          <section>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400"><LayoutGrid size={13} /> فقاعات النقاط</p>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'month' as const, label: 'الشهر' },
                { id: 'total' as const, label: 'الإجمالي' },
                { id: 'hidden' as const, label: 'مخفية' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => { onChange({ bubble: opt.id }); sfx.tap() }}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                    prefs.bubble === opt.id
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                      : 'border-slate-200 text-slate-500 hover:border-slate-300 dark:border-slate-800 dark:text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          <section>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400"><Image size={13} /> حجم الصورة</p>
            <div className="flex items-center gap-2.5">
              <span className="text-[10px] text-slate-400">صغير</span>
              <input
                type="range" min={44} max={96} step={4} value={prefs.avatarSize}
                onChange={(e) => onChange({ avatarSize: Number(e.target.value) })}
                className="h-1 flex-1 accent-slate-900 dark:accent-slate-200"
              />
              <span className="text-[10px] text-slate-400">كبير</span>
              <span className="w-9 rounded-md bg-slate-100 py-0.5 text-center text-[11px] tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">{prefs.avatarSize}</span>
            </div>
          </section>

          <section>
            <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">الترتيب</p>
            <div className="flex gap-1.5">
              {[
                { id: 'name' as const, label: 'بالاسم' },
                { id: 'points' as const, label: 'بالنقاط' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => { onChange({ order: opt.id }); sfx.tap() }}
                  className={`flex-1 rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                    prefs.order === opt.id
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                      : 'border-slate-200 text-slate-500 hover:border-slate-300 dark:border-slate-800 dark:text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="border-t border-slate-100 px-4 py-2.5 dark:border-slate-800">
          <button onClick={onClose} className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900">تم</button>
        </div>
      </div>
    </div>
  )
}
