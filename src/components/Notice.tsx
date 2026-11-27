import { useEffect, useState } from 'react'
import { AlertCircle, X } from 'lucide-react'

// A single elegant toast for friendly error messages, shown at the bottom
// of the screen. It never displays technical details.
export function Notice() {
  const [message, setMessage] = useState('')
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const onNotice = (ev: Event) => {
      const detail = (ev as CustomEvent<{ message: string }>).detail
      if (!detail?.message) return
      setMessage(detail.message)
      setVisible(true)
      clearTimeout(timer)
      timer = setTimeout(() => setVisible(false), 5000)
    }
    window.addEventListener('sabeel-notice', onNotice)
    return () => {
      window.removeEventListener('sabeel-notice', onNotice)
      clearTimeout(timer)
    }
  }, [])

  if (!visible) return null
  return (
    <div
      role="alert"
      className="animate-toast-in fixed bottom-5 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-md rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xl shadow-slate-900/20 px-4 py-3 flex items-start gap-3"
    >
      <AlertCircle size={18} className="mt-0.5 shrink-0 text-rose-400 dark:text-rose-500" />
      <p className="flex-1 text-sm leading-relaxed">{message}</p>
      <button onClick={() => setVisible(false)} aria-label="إغلاق" className="shrink-0 opacity-60 hover:opacity-100 transition">
        <X size={16} />
      </button>
    </div>
  )
}
