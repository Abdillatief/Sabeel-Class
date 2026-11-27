import { useMemo, useState } from 'react'
import { Copy, MessageCircle, Printer } from 'lucide-react'
import type { AttendanceRecord, PointEvent, ReportSend, Student, Teacher } from '../types'
import { Avatar } from './Avatar'
import { monthKey, monthLabel, normalizePhone, whatsappLink } from '../lib/utils'
import { sfx } from '../lib/sound'
import { safe } from '../lib/errors'
import { logReportSend } from '../services/store'
import { monthPoints } from './StudentsTab'

export function ReportTab({ teacher, students, events, attendance, sends, onReload }: {
  teacher: Teacher
  students: Student[]
  events: PointEvent[]
  attendance: AttendanceRecord[]
  sends: ReportSend[]
  onReload: () => void
}) {
  const [studentId, setStudentId] = useState(students[0]?.id ?? '')
  const [copied, setCopied] = useState(false)
  const month = monthKey()
  const student = students.find((s) => s.id === studentId) ?? students[0]

  const monthEvents = useMemo(
    () => events.filter((e) => e.studentId === student?.id && e.month === month).sort((a, b) => b.createdAt - a.createdAt),
    [events, student, month],
  )
  const bySkill = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of monthEvents) map.set(e.skillName, (map.get(e.skillName) ?? 0) + e.points)
    return [...map.entries()]
  }, [monthEvents])

  // Month attendance — separate from all-time, so the parent is never misled.
  const monthAtt = attendance.filter((a) => a.date.startsWith(month) && a.marks[student?.id ?? ''])
  const monthPresent = monthAtt.filter((a) => a.marks[student!.id] === 'present').length
  const monthLate = monthAtt.filter((a) => a.marks[student!.id] === 'late').length
  const monthAbsent = monthAtt.filter((a) => a.marks[student!.id] === 'absent').length
  const monthTotal = monthAtt.length
  const monthRate = monthTotal ? Math.round((monthPresent / monthTotal) * 100) : 0

  const allAtt = attendance.filter((a) => a.marks[student?.id ?? ''])
  const allPresent = allAtt.filter((a) => a.marks[student!.id] === 'present').length
  const allRate = allAtt.length ? Math.round((allPresent / allAtt.length) * 100) : 0

  const total = student ? monthPoints(student.id, events, month) : 0
  const maxSkill = bySkill.length ? Math.max(...bySkill.map(([, p]) => Math.abs(p)), 1) : 1

  const reportText = student
    ? `تقرير ${student.name} — ${monthLabel(month)}\nأكاديمية سبيل\n\nنقاط الشهر: ${total}\n${bySkill.map(([n, p]) => `• ${n}: ${p} نقطة`).join('\n')}\n\nحضور الشهر: حاضر ${monthPresent}، متأخر ${monthLate}، غائب ${monthAbsent} (نسبة الحضور ${monthRate}%)\nالحضور الإجمالي: ${allRate}%\n\nآخر النشاطات:\n${monthEvents.slice(0, 5).map((e) => `• ${e.skillName} ${e.points > 0 ? `+${e.points}` : e.points} — ${e.date}`).join('\n') || 'لا نشاطات بعد.'}`
    : ''

  const wa = student ? whatsappLink(student.parentPhone, student.countryCode ?? '20', reportText) : null

  async function log(channel: ReportSend['channel']) {
    if (!student) return
    await safe(async () => {
      await logReportSend(teacher.uid, { studentId: student.id, studentName: student.name, month, channel })
      onReload()
    })
  }

  if (!student) {
    return <p className="text-sm text-slate-400">أضف طالباً أولاً من تبويب الطلاب والنقاط.</p>
  }

  return (
    <div className="space-y-4">
      <select value={student.id} onChange={(e) => setStudentId(e.target.value)} className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm outline-none">
        {students.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>

      <div className="rounded-3xl bg-white dark:bg-slate-900 p-5 ring-1 ring-slate-200 dark:ring-slate-800 animate-fade-up">
        <div className="flex items-center gap-3">
          <Avatar variant={student.avatar} color={student.avatarColor} size={56} />
          <div>
            <p className="font-bold text-lg">{student.name}</p>
            <p className="text-sm text-slate-400">تقرير {monthLabel(month)}</p>
          </div>
          <span className="mr-auto rounded-full bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300 font-bold px-3 py-1 text-sm">{total} نقطة</span>
        </div>

        <p className="mt-5 font-semibold text-sm">النقاط حسب المهارة</p>
        <div className="mt-2 space-y-2">
          {bySkill.map(([name, pts]) => (
            <div key={name} className="flex items-center gap-2 text-sm">
              <span className="w-20 shrink-0">{name}</span>
              <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${(Math.abs(pts) / maxSkill) * 100}%` }} />
              </div>
              <span className="w-12 text-left font-bold">{pts}</span>
            </div>
          ))}
          {bySkill.length === 0 && <p className="text-xs text-slate-400">لا نقاط هذا الشهر بعد.</p>}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-sky-50 dark:bg-sky-900/20 p-3">
            <p className="font-semibold">حضور الشهر</p>
            <p className="mt-1 text-slate-600 dark:text-slate-300">حاضر {monthPresent} · متأخر {monthLate} · غائب {monthAbsent}</p>
            <p className="font-bold text-sky-600">نسبة الحضور {monthRate}%</p>
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800 p-3">
            <p className="font-semibold">الحضور الإجمالي</p>
            <p className="mt-1 text-slate-600 dark:text-slate-300">{allAtt.length} يوماً مسجلاً</p>
            <p className="font-bold">{allRate}%</p>
          </div>
        </div>

        <p className="mt-5 font-semibold text-sm">آخر النشاطات</p>
        <ul className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
          {monthEvents.slice(0, 8).map((e) => (
            <li key={e.id}>• {e.skillName} {e.points > 0 ? `+${e.points}` : e.points} — {e.date}</li>
          ))}
          {monthEvents.length === 0 && <li className="text-xs text-slate-400">لا نشاطات بعد هذا الشهر.</li>}
        </ul>
      </div>

      <div className="flex flex-wrap gap-2">
        {wa ? (
          <a href={wa} target="_blank" rel="noreferrer" onClick={() => { void log('whatsapp'); sfx.save() }}
            className="flex-1 min-w-40 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 px-4 text-sm text-center flex items-center justify-center gap-2">
            <MessageCircle size={16} /> إرسال واتساب لولي الأمر
          </a>
        ) : (
          <p className="flex-1 rounded-2xl bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 text-sm px-4 py-3">
            لا يوجد رقم واتساب لولي الأمر — أضفه من بيانات الطالب أولاً. الرقم الحالي: {student.parentPhone || 'غير مسجل'}.
          </p>
        )}
        <button
          onClick={async () => { await navigator.clipboard.writeText(reportText); setCopied(true); setTimeout(() => setCopied(false), 2000); void log('copy'); sfx.save() }}
          className="rounded-2xl bg-white dark:bg-slate-900 px-4 py-3 text-sm font-semibold ring-1 ring-slate-200 dark:ring-slate-700 flex items-center gap-1.5"
        >
          <Copy size={16} /> {copied ? 'تم النسخ ✓' : 'نسخ نص التقرير'}
        </button>
        <button
          onClick={() => { void log('print'); window.print() }}
          className="rounded-2xl bg-white dark:bg-slate-900 px-4 py-3 text-sm font-semibold ring-1 ring-slate-200 dark:ring-slate-700 flex items-center gap-1.5"
        >
          <Printer size={16} /> طباعة
        </button>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 p-4 ring-1 ring-slate-200 dark:ring-slate-800">
        <p className="font-semibold text-sm">سجل الإرسال — {student.name}</p>
        {sends.filter((s) => s.studentId === student.id).slice(0, 5).map((s) => (
          <p key={s.id} className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {new Date(s.createdAt).toLocaleString('ar-EG')} — {s.channel === 'whatsapp' ? 'واتساب' : s.channel === 'copy' ? 'نسخ' : 'طباعة'} — {monthLabel(s.month)}
          </p>
        ))}
        {sends.filter((s) => s.studentId === student.id).length === 0 && <p className="text-xs text-slate-400 mt-1">لم يُرسل هذا التقرير بعد.</p>}
        {student.parentPhone && <p className="text-xs text-slate-400 mt-2" dir="ltr">wa.me/{normalizePhone(student.parentPhone, student.countryCode ?? '20')}</p>}
      </div>
    </div>
  )
}
