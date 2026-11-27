import { useState } from 'react'
import { Check, ShieldCheck, X } from 'lucide-react'
import type { Teacher } from '../types'
import { sfx } from '../lib/sound'
import { safe } from '../lib/errors'
import { archiveFinishedMonths, setTeacherStatus } from '../services/store'
import { monthKey } from '../lib/utils'

export function AdminTab({ teacherId, teachers, onReload, archiveData }: {
  teacherId: string
  teachers: Teacher[]
  onReload: () => void
  archiveData: { students: import('../types').Student[]; events: import('../types').PointEvent[] }
}) {
  const [busy, setBusy] = useState('')
  const [archivedMsg, setArchivedMsg] = useState('')
  const pending = teachers.filter((t) => t.status === 'pending')
  const approved = teachers.filter((t) => t.status === 'approved')
  const rejected = teachers.filter((t) => t.status === 'rejected')

  async function setStatus(t: Teacher, status: Teacher['status']) {
    setBusy(t.id)
    await safe(async () => {
      await setTeacherStatus(t.id, status)
      sfx.save()
      onReload()
    })
    setBusy('')
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-sky-50 dark:bg-sky-900/20 p-4 flex items-start gap-3">
        <ShieldCheck className="text-sky-600 shrink-0 mt-0.5" size={20} />
        <p className="text-sm text-slate-600 dark:text-slate-300">
          هذه الصفحة للأدمن فقط. هنا توافق على طلبات تسجيل المعلمين أو ترفضها، وتدير الحسابات. المعلم المعتمد فقط هو من يستطيع إضافة فصول وطلاب.
        </p>
      </div>

      <section>
        <h2 className="font-bold">طلبات تسجيل المعلمين — بانتظار الموافقة ({pending.length})</h2>
        <div className="mt-2 space-y-2">
          {pending.map((t) => (
            <div key={t.id} className="rounded-2xl bg-white dark:bg-slate-900 p-4 ring-1 ring-slate-200 dark:ring-slate-800 flex flex-wrap items-center gap-3">
              {t.photoURL && <img src={t.photoURL} alt="" className="h-10 w-10 rounded-full object-cover" referrerPolicy="no-referrer" />}
              <div className="flex-1 min-w-40">
                <p className="font-bold text-sm">{t.name}</p>
                <p className="text-xs text-slate-400" dir="ltr">{t.email}</p>
                <p className="text-xs text-slate-400">{new Date(t.createdAt).toLocaleString('ar-EG')}</p>
              </div>
              <button disabled={busy === t.id} onClick={() => setStatus(t, 'approved')} className="rounded-xl bg-emerald-500 text-white px-4 py-2 text-sm font-bold flex items-center gap-1"><Check size={15} /> قبول</button>
              <button disabled={busy === t.id} onClick={() => setStatus(t, 'rejected')} className="rounded-xl bg-red-50 dark:bg-red-900/20 text-red-500 px-4 py-2 text-sm font-bold flex items-center gap-1"><X size={15} /> رفض</button>
            </div>
          ))}
          {pending.length === 0 && <p className="text-sm text-slate-400">لا توجد طلبات معلقة حالياً.</p>}
        </div>
      </section>

      <section>
        <h2 className="font-bold">المعلمون المعتمدون ({approved.length})</h2>
        <div className="mt-2 space-y-1.5">
          {approved.map((t) => (
            <div key={t.id} className="rounded-2xl bg-white dark:bg-slate-900 px-4 py-3 ring-1 ring-slate-200 dark:ring-slate-800 flex items-center gap-3 text-sm">
              <span className="flex-1"><span className="font-semibold">{t.name}</span> <span className="text-slate-400" dir="ltr">· {t.email}</span> {t.role === 'admin' && <span className="text-xs font-bold text-sky-600">· أدمن</span>}</span>
              {t.role !== 'admin' && (
                <button onClick={() => setStatus(t, 'rejected')} className="text-xs text-red-400 underline">إيقاف الحساب</button>
              )}
            </div>
          ))}
        </div>
      </section>

      {rejected.length > 0 && (
        <section>
          <h2 className="font-bold">طلبات مرفوضة ({rejected.length}) — يمكن لصاحبها إعادة إرسال الطلب من شاشة الدخول</h2>
          <div className="mt-2 space-y-1.5">
            {rejected.map((t) => (
              <div key={t.id} className="rounded-2xl bg-white dark:bg-slate-900 px-4 py-3 ring-1 ring-slate-200 dark:ring-slate-800 flex items-center gap-3 text-sm">
                <span className="flex-1"><span className="font-semibold">{t.name}</span> <span className="text-slate-400" dir="ltr">· {t.email}</span></span>
                <button onClick={() => setStatus(t, 'approved')} className="text-xs text-emerald-600 underline">قبول الآن</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl bg-white dark:bg-slate-900 p-4 ring-1 ring-slate-200 dark:ring-slate-800">
        <h2 className="font-bold">الأرشفة اليدوية</h2>
        <p className="text-sm text-slate-500 mt-1">الشهر الحالي: {monthKey()} — الأرشفة تتم تلقائياً عند فتح المتصدرين، ويمكنك تشغيلها يدوياً هنا لكل معلم.</p>
        <button
          onClick={async () => {
            setArchivedMsg('جارٍ الأرشفة…')
            await safe(async () => {
              const done = await archiveFinishedMonths(teacherId, archiveData.students, archiveData.events)
              setArchivedMsg(done.length ? `تمت أرشفة ${done.length} شهراً.` : 'لا توجد شهور منتهية بأحداث نقاط بعد.')
              sfx.save()
            })
          }}
          className="mt-3 rounded-xl bg-sky-500 text-white px-4 py-2 text-sm font-bold"
        >
          أرشفة الشهور المنتهية الآن
        </button>
        {archivedMsg && <p className="text-sm text-sky-600 mt-2">{archivedMsg}</p>}
      </section>
    </div>
  )
}
