import { useState } from 'react'
import { HelpCircle, LogOut, Star } from 'lucide-react'
import type { AttendanceRecord, PointEvent, ReportSend, SabeelClass, Student, Teacher } from '../types'
import { Logo } from './Logo'
import { sfx } from '../lib/sound'
import { safe } from '../lib/errors'
import { updateTeacherProfile } from '../services/store'

export function ProfileTab({ teacher, classes, students, events, attendance, sends, onReload, onLogout, onShowTour }: {
  teacher: Teacher
  classes: SabeelClass[]
  students: Student[]
  events: PointEvent[]
  attendance: AttendanceRecord[]
  sends: ReportSend[]
  onReload: () => void
  onLogout: () => void
  onShowTour: () => void
}) {
  const [name, setName] = useState(teacher.name)
  const [phone, setPhone] = useState(teacher.phone ?? '')
  const [bio, setBio] = useState(teacher.bio ?? '')
  const [saved, setSaved] = useState(false)
  const [confirmLogout, setConfirmLogout] = useState(false)

  const pointsAwarded = events.filter((e) => e.points > 0).reduce((s, e) => s + e.points, 0)
  const sessions = new Set(attendance.map((a) => a.date)).size
  const totalMarks = attendance.reduce((s, a) => s + Object.keys(a.marks).length, 0)
  const presentMarks = attendance.reduce((s, a) => s + Object.values(a.marks).filter((m) => m === 'present').length, 0)
  const rate = totalMarks ? Math.round((presentMarks / totalMarks) * 100) : 0

  // Star of the week — most points in the last 7 days.
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
  const weekTotals = new Map<string, number>()
  for (const e of events) if (e.createdAt >= weekAgo) weekTotals.set(e.studentId, (weekTotals.get(e.studentId) ?? 0) + e.points)
  const starId = [...weekTotals.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  const star = students.find((s) => s.id === starId)

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-white dark:bg-slate-900 p-5 ring-1 ring-slate-200 dark:ring-slate-800 flex items-center gap-4 animate-fade-up">
        {teacher.photoURL ? (
          <img src={teacher.photoURL} alt={teacher.name} className="h-16 w-16 rounded-full object-cover ring-2 ring-sky-200" referrerPolicy="no-referrer" />
        ) : (
          <Logo size={64} />
        )}
        <div>
          <p className="font-bold text-lg">{teacher.name}</p>
          <p className="text-sm text-slate-500 dark:text-slate-400" dir="ltr">{teacher.email}</p>
          <p className="text-xs mt-1 inline-block rounded-full bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300 px-2 py-0.5 font-bold">
            {teacher.role === 'admin' ? 'أدمن الأكاديمية' : 'معلم'} · {teacher.status === 'approved' ? 'معتمد' : teacher.status === 'pending' ? 'بانتظار الموافقة' : 'مرفوض'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ['الحلقات', classes.length],
          ['الطلاب', students.length],
          ['نقاط منحتها', pointsAwarded],
          ['الحصص', sessions],
          ['نسبة الحضور', `${rate}%`],
          ['تقارير مرسلة', sends.length],
        ].map(([label, value]) => (
          <div key={label as string} className="rounded-2xl bg-white dark:bg-slate-900 p-3 ring-1 ring-slate-200 dark:ring-slate-800">
            <p className="font-bold text-lg text-sky-600">{value}</p>
            <p className="text-xs text-slate-400">{label}</p>
          </div>
        ))}
      </div>

      {star && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-900/20 p-4 flex items-center gap-3">
          <Star className="text-amber-500" size={22} />
          <p className="text-sm"><span className="font-bold">نجم الأسبوع:</span> {star.name} — {weekTotals.get(star.id)} نقطة خلال آخر 7 أيام.</p>
        </div>
      )}

      <div className="rounded-3xl bg-white dark:bg-slate-900 p-5 ring-1 ring-slate-200 dark:ring-slate-800 space-y-3">
        <p className="font-bold">تعديل بياناتي</p>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="الاسم" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-sky-400" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="رقم الهاتف" dir="ltr" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-sky-400" />
        <textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="نبذة قصيرة عنك (اختياري)" rows={2} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-sky-400" />
        <button
          onClick={async () => {
            await safe(async () => {
              await updateTeacherProfile(teacher.uid, { name: name.trim() || teacher.name, phone: phone.trim(), bio: bio.trim() })
              setSaved(true)
              setTimeout(() => setSaved(false), 2000)
              sfx.save()
              onReload()
            })
          }}
          className="rounded-xl bg-sky-500 text-white px-5 py-2.5 text-sm font-bold"
        >
          حفظ التعديلات
        </button>
        {saved && <p className="text-sm text-emerald-600">تم الحفظ ✓</p>}
      </div>

      <button onClick={() => { onShowTour(); sfx.tap() }} className="w-full rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 py-3 text-sm font-semibold text-sky-600 dark:text-sky-400 flex items-center justify-center gap-2">
        <HelpCircle size={16} /> إعادة شرح استخدام التطبيق
      </button>

      <div className="rounded-3xl bg-white dark:bg-slate-900 p-5 ring-1 ring-slate-200 dark:ring-slate-800">
        {!confirmLogout ? (
          <button onClick={() => setConfirmLogout(true)} className="w-full rounded-2xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 font-bold py-3 text-sm flex items-center justify-center gap-2">
            <LogOut size={16} /> تسجيل الخروج
          </button>
        ) : (
          <div className="text-center space-y-3">
            <p className="font-bold">تأكيد الخروج</p>
            <p className="text-sm text-slate-500">سيتم تسجيل خروجك من هذا الجهاز. بياناتك وفصولك وطلابك تبقى محفوظة في حسابك.</p>
            <div className="flex gap-2">
              <button onClick={onLogout} className="flex-1 rounded-2xl bg-red-500 text-white font-bold py-2.5 text-sm">نعم، تسجيل الخروج</button>
              <button onClick={() => setConfirmLogout(false)} className="flex-1 rounded-2xl bg-slate-100 dark:bg-slate-800 font-semibold py-2.5 text-sm">إلغاء</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
