import { useEffect, useState } from 'react'
import { BellRing, Check, Clock, X } from 'lucide-react'
import type { AttendanceMark, SabeelClass, Student, Teacher } from '../types'
import { Avatar } from './Avatar'
import { dateKey, formatDate } from '../lib/utils'
import { sfx } from '../lib/sound'
import { safe } from '../lib/errors'
import { getAttendance, saveAttendance } from '../services/store'

export function AttendanceTab({ teacher, classes, students, onReload }: { teacher: Teacher; classes: SabeelClass[]; students: Student[]; onReload: () => void }) {
  const [classId, setClassId] = useState(classes[0]?.id ?? '')
  const [date, setDate] = useState(dateKey())
  const [marks, setMarks] = useState<Record<string, AttendanceMark>>({})
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  const activeClass = classes.find((c) => c.id === classId) ?? classes[0]
  const classStudents = students.filter((s) => s.classId === (activeClass?.id ?? ''))
  const isToday = date === dateKey()

  useEffect(() => {
    void safe(async () => {
      if (!activeClass) return
      const rec = await getAttendance(teacher.uid, activeClass.id, date)
      setMarks(rec?.marks ?? {})
      setSaved(Boolean(rec))
    })
  }, [teacher.uid, activeClass?.id, date])

  function mark(id: string, m: AttendanceMark) {
    setMarks((prev) => ({ ...prev, [id]: m }))
    setSaved(false)
    sfx.attendance()
  }

  async function handleSave() {
    if (!activeClass) return
    setBusy(true)
    // Unmarked students are recorded as absent — a forgotten mark is never
    // silently counted as present.
    const full: Record<string, AttendanceMark> = {}
    for (const s of classStudents) full[s.id] = marks[s.id] ?? 'absent'
    await safe(async () => {
      await saveAttendance(teacher.uid, activeClass.id, date, full)
      setMarks(full)
      setSaved(true)
      sfx.save()
      onReload()
    })
    setBusy(false)
  }

  const counts = { present: 0, late: 0, absent: 0 }
  for (const s of classStudents) {
    const m = marks[s.id] ?? 'absent'
    counts[m]++
  }

  return (
    <div className="space-y-4">
      {isToday && !saved && classStudents.length > 0 && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 px-4 py-3 text-sm flex items-center gap-2">
          <BellRing size={16} /> تذكير: لم تسجّل حضور اليوم بعد لحلقة {activeClass?.name ?? ''}.
        </div>
      )}
      <div className="flex flex-wrap gap-2 items-center">
        {classes.map((c) => (
          <button key={c.id} onClick={() => setClassId(c.id)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${c.id === activeClass?.id ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'}`}>{c.name}</button>
        ))}
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm outline-none" />
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400">{formatDate(date)} · حاضر {counts.present} · متأخر {counts.late} · غائب {counts.absent}</p>
      {saved && <p className="rounded-xl bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 text-sm px-4 py-2">تم حفظ حضور هذا اليوم.</p>}

      <div className="space-y-2">
        {classStudents.map((s, i) => {
          const m = marks[s.id]
          return (
            <div key={s.id} className={`animate-fade-up stagger-${(i % 5) + 1} flex items-center gap-3 rounded-2xl bg-white dark:bg-slate-900 p-3 ring-1 ring-slate-200 dark:ring-slate-800`}>
              <Avatar variant={s.avatar} color={s.avatarColor} size={44} />
              <span className="flex-1 font-semibold text-sm">{s.name}</span>
              <div className="flex gap-1.5">
                <button onClick={() => mark(s.id, 'present')} className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition-colors duration-150 ${m === 'present' ? 'bg-emerald-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}><Check size={14} /> حاضر</button>
                <button onClick={() => mark(s.id, 'late')} className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition-colors duration-150 ${m === 'late' ? 'bg-amber-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}><Clock size={14} /> متأخر</button>
                <button onClick={() => mark(s.id, 'absent')} className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition-colors duration-150 ${m === 'absent' ? 'bg-red-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}><X size={14} /> غائب</button>
              </div>
            </div>
          )
        })}
        {classStudents.length === 0 && <p className="text-sm text-slate-400">لا يوجد طلاب في هذه الحلقة بعد.</p>}
      </div>

      <button disabled={busy || classStudents.length === 0} onClick={handleSave} className="w-full rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-bold py-3 disabled:opacity-50">
        {busy ? 'جارٍ الحفظ…' : 'حفظ الحضور'}
      </button>
      <p className="text-xs text-slate-400">الطالب الذي لا تعلّمه يُسجَّل غائباً تلقائياً عند الحفظ. نسبة الحضور تُحسب من «حاضر» فقط، والمتأخر يظهر منفصلاً.</p>
    </div>
  )
}
