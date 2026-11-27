// The official Sabeel logo is a JPEG (white background, no transparency).
// To keep it a clean "cutout" in both light and dark mode we show it inside
// a white circular badge — so no white square ever appears in dark mode.
export function Logo({ size = 56, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-700 overflow-hidden shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <img src="/sabeel-logo.jpg" alt="Sabeel — سبيل" width={size} height={size} className="h-full w-full object-cover" />
    </span>
  )
}

export function LoadingScreen({ message = 'جارٍ تحميل البيانات…' }: { message?: string }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-5 bg-sky-50 dark:bg-slate-950 px-6 text-center">
      <div className="animate-[float_2s_ease-in-out_infinite]">
        <Logo size={96} />
      </div>
      <div>
        <p className="text-xl font-bold text-slate-800 dark:text-slate-100">Sabeel Class</p>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">نظام سبيل لإدارة الحلقات</p>
      </div>
      <div className="h-1.5 w-48 overflow-hidden rounded-full bg-sky-200/70 dark:bg-sky-900">
        <div className="h-full w-1/2 rounded-full bg-sky-500 animate-[loading_1.2s_ease-in-out_infinite]" />
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">{message}</p>
    </div>
  )
}
