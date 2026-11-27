import { useMemo, useState } from 'react'
import { Award, Check, Dices, Download, Minus, Plus, Search, Sparkles, Trash2, Undo2, Upload, X } from 'lucide-react'
import { AVATAR_COLORS, type PointEvent, type SabeelClass, type Skill, type Student, type Teacher } from '../types'
import { Avatar, randomAvatar } from './Avatar'
import { skillStyle } from '../lib/skillStyles'
import { dateKey, downloadTextFile, monthKey, normalizePhone } from '../lib/utils'
import { sfx } from '../lib/sound'
import { notifyError, safe } from '../lib/errors'
import { awardPoints, createClass, createStudent, deleteClass, deletePointEvent, deleteStudent, renameClass, updateStudent } from '../services/store'

interface Props {
  teacher: Teacher
  classes: SabeelClass[]
  students: Student[]
  skills: Skill[]
  events: PointEvent[]
  onReload: () => void
  // Optimistic point updates: the tab patches the event list immediately
  // (no full reload) and the save happens in the background.
  onEventsChange: (updater: (prev: PointEvent[]) => PointEvent[]) => void
}

export function monthPoints(studentId: string, events: PointEvent[], month = monthKey()) {
  return events.filter((e) => e.studentId === studentId && e.month === month).reduce((s, e) => s + e.points, 0)
}

export function StudentsTab({ teacher, classes, students, skills, events, onReload, onEventsChange }: Props) {
  const [classId, setClassId] = useState(classes[0]?.id ?? '')
  const [search, setSearch] = useState('')
  const [showAddClass, setShowAddClass] = useState(false)
  const [newClassName, setNewClassName] = useState('')
  const [showAddStudent, setShowAddStudent] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [importText, setImportText] = useState('')
  const [awardStudent, setAwardStudent] = useState<Student | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [floatBadge, setFloatBadge] = useState<{ key: number; points: number } | null>(null)
  const [awardedSkill, setAwardedSkill] = useState<string | null>(null)

  const activeClass = classes.find((c) => c.id === classId) ?? classes[0]
  const classStudents = useMemo(
    () => students.filter((s) => s.classId === (activeClass?.id ?? '') && s.name.toLowerCase().includes(search.trim().toLowerCase())),
    [students, activeClass, search],
  )
  const month = monthKey()

  async function handleAddClass() {
    if (!newClassName.trim()) return
    setBusy(true)
    await safe(async () => {
      await createClass(teacher.uid, newClassName)
      setNewClassName('')
      setShowAddClass(false)
      sfx.save()
      onReload()
    })
    setBusy(false)
  }

  async function handleImport() {
    const lines = importText.split('\n').map((l) => l.trim()).filter(Boolean)
    if (lines.length === 0 || !activeClass) return
    setBusy(true)
    await safe(async () => {
      let added = 0
      for (const line of lines) {
        const parts = line.split(/[,;\t|]/).map((p) => p.trim()).filter(Boolean)
        const name = parts[0]
        if (!name) continue
        if (students.some((s) => s.classId === activeClass.id && s.name === name)) continue // skip duplicate
        const phoneRaw = parts[1] || ''
        await createStudent(teacher.uid, {
          classId: activeClass.id,
          name,
          avatar: randomAvatar(),
          avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
          parentName: parts[2] || '',
          parentPhone: phoneRaw ? normalizePhone(phoneRaw, '20') : '',
          countryCode: '20',
        })
        added++
      }
      setImportText('')
      setShowImport(false)
      setMsg(`تمت إضافة ${added} طالب.`)
      sfx.save()
      onReload()
    })
    setBusy(false)
  }

  function exportCsv() {
    if (!activeClass) return
    const rows = [['الاسم', 'نقاط الشهر', 'إجمالي النقاط', 'هاتف ولي الأمر']]
    for (const s of classStudents) {
      const total = events.filter((e) => e.studentId === s.id).reduce((a, e) => a + e.points, 0)
      rows.push([s.name, String(monthPoints(s.id, events, month)), String(total), s.parentPhone ?? ''])
    }
    downloadTextFile(`sabeel-${activeClass.name}-${month}.csv`, rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n'))
    sfx.save()
  }

  // Awarding is instant: the points update on screen FIRST, the save
  // happens in the background, and if it fails the points roll back.
  async function handleAward(skill: Skill, deduct = false) {
    if (!awardStudent || !activeClass) return
    const points = deduct ? -skill.points : skill.points
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const ev: PointEvent = {
      id: tempId, teacherId: teacher.uid, studentId: awardStudent.id, classId: activeClass.id,
      skillId: skill.id, skillName: skill.name, points, month, date: dateKey(), createdAt: Date.now(),
    }
    onEventsChange((prev) => [...prev, ev])
    setAwardedSkill(skill.id)
    setTimeout(() => setAwardedSkill((cur) => (cur === skill.id ? null : cur)), 1200)
    if (deduct) {
      sfx.deduct()
    } else {
      sfx.award()
      setCelebrate(true)
      setTimeout(() => setCelebrate(false), 900)
      setFloatBadge({ key: Date.now(), points })
      setTimeout(() => setFloatBadge(null), 1100)
    }
    try {
      const id = await awardPoints(teacher.uid, {
        studentId: awardStudent.id, classId: activeClass.id, skillId: skill.id,
        skillName: skill.name, points, month, date: dateKey(),
      })
      onEventsChange((prev) => prev.map((e) => (e.id === tempId ? { ...e, id } : e)))
    } catch (e) {
      // Saving failed: roll the points back so the screen never lies.
      onEventsChange((prev) => prev.filter((e) => e.id !== tempId))
      notifyError(e)
    }
  }

  async function handleUndo(ev: PointEvent) {
    onEventsChange((prev) => prev.filter((e) => e.id !== ev.id))
    sfx.delete()
    try {
      await deletePointEvent(ev.id)
    } catch (e) {
      onEventsChange((prev) => [...prev, ev].sort((a, b) => b.createdAt - a.createdAt))
      notifyError(e)
    }
  }

  const studentEvents = (id: string) => events.filter((e) => e.studentId === id).slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 5)

  return (
    <div className="space-y-4">
      {msg && <p className="rounded-xl bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 text-sm px-4 py-2">{msg}</p>}

      {/* Class picker */}
      <div className="flex flex-wrap items-center gap-2">
        {classes.map((c) => (
          <button key={c.id} onClick={() => { setClassId(c.id); sfx.tap() }}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${c.id === activeClass?.id ? 'bg-sky-500 text-white shadow-sm' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 ring-1 ring-slate-200 dark:ring-slate-700'}`}>
            {c.name}
          </button>
        ))}
        <button onClick={() => setShowAddClass(true)} className="rounded-full px-4 py-2 text-sm font-semibold bg-white dark:bg-slate-900 text-sky-600 ring-1 ring-sky-200 dark:ring-sky-800">+ حلقة جديدة</button>
        {activeClass && (
          <button onClick={async () => { const n = prompt('اسم الحلقة الجديد:', activeClass.name); if (n) { await safe(async () => { await renameClass(activeClass.id, n); onReload() }) } }} className="text-xs text-slate-400 underline">تعديل الاسم</button>
        )}
        {activeClass && (
          <button onClick={async () => { if (confirm(`حذف حلقة "${activeClass.name}"؟ سيبقى الطلاب والنقاط في قاعدة البيانات حتى تحذفهم بنفسك.`)) { await safe(async () => { await deleteClass(activeClass.id); sfx.delete(); onReload() }) } }} className="text-xs text-red-400 underline">حذف الحلقة</button>
        )}
      </div>

      {showAddClass && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 p-4 ring-1 ring-slate-200 dark:ring-slate-800 flex gap-2">
          <input value={newClassName} onChange={(e) => setNewClassName(e.target.value)} placeholder="اسم الحلقة، مثال: حلقة النور" className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-sky-400" />
          <button disabled={busy} onClick={handleAddClass} className="rounded-xl bg-sky-500 text-white px-4 py-2 text-sm font-bold">إضافة</button>
          <button onClick={() => setShowAddClass(false)} className="text-slate-400 px-2"><X size={18} /></button>
        </div>
      )}

      {/* Search + actions */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-40">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث عن طالب…" className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pr-9 pl-3 py-2.5 text-sm outline-none focus:border-sky-400" />
        </div>
        <button onClick={() => setShowAddStudent(true)} className="rounded-2xl bg-sky-500 text-white px-4 py-2.5 text-sm font-bold">+ إضافة طالب</button>
        <button onClick={() => setShowImport(true)} className="rounded-2xl bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-semibold ring-1 ring-slate-200 dark:ring-slate-700 flex items-center gap-1.5"><Upload size={16} /> استيراد جماعي</button>
        <button onClick={exportCsv} className="rounded-2xl bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-semibold ring-1 ring-slate-200 dark:ring-slate-700 flex items-center gap-1.5"><Download size={16} /> تصدير CSV</button>
      </div>

      {showImport && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 p-4 ring-1 ring-slate-200 dark:ring-slate-800 space-y-2">
          <p className="text-sm font-semibold">استيراد جماعي — الصق سطراً لكل طالب: الاسم، هاتف ولي الأمر، اسم ولي الأمر</p>
          <textarea value={importText} onChange={(e) => setImportText(e.target.value)} rows={5} dir="rtl" placeholder={'أحمد محمد، 01012345678، محمد\nسارة علي، 01123456789'} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-sky-400" />
          <div className="flex gap-2">
            <button disabled={busy} onClick={handleImport} className="rounded-xl bg-sky-500 text-white px-4 py-2 text-sm font-bold">استيراد</button>
            <button onClick={() => setShowImport(false)} className="rounded-xl px-4 py-2 text-sm text-slate-500">إلغاء</button>
          </div>
          <p className="text-xs text-slate-400">الطلاب المكررون بنفس الاسم في الحلقة يُتخطَّون تلقائياً.</p>
        </div>
      )}

      {showAddStudent && activeClass && <AddStudentForm teacher={teacher} classId={activeClass.id} onDone={() => { setShowAddStudent(false); onReload() }} onCancel={() => setShowAddStudent(false)} />}

      {/* Students grid */}
      {classStudents.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 p-8 text-center text-slate-500 dark:text-slate-400 ring-1 ring-slate-200 dark:ring-slate-800">
          لا يوجد طلاب بعد في هذه الحلقة. أضف أول طالب من الأعلى.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {classStudents.map((s, i) => {
            const pts = monthPoints(s.id, events, month)
            return (
              <div key={s.id} role="button" tabIndex={0}
                onClick={() => { setAwardStudent(s); sfx.tap() }}
                onKeyDown={(e) => { if (e.key === 'Enter') { setAwardStudent(s); sfx.tap() } }}
                className={`animate-fade-up stagger-${(i % 5) + 1} relative rounded-3xl bg-white dark:bg-slate-900 p-4 text-center ring-1 ring-slate-200 dark:ring-slate-800 shadow-sm hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98] transition text-right cursor-pointer`}>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300 text-xs font-bold px-2.5 py-1">
                    <Sparkles size={12} /> {pts} نقطة
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-400">هذا الشهر</span>
                    <button title="حذف الطالب" aria-label={`حذف الطالب ${s.name}`}
                      onClick={async (e) => { e.stopPropagation(); if (confirm(`حذف الطالب "${s.name}" نهائياً؟ سيتم حذف نقاطه وسجلات حضوره أيضاً.`)) { await safe(async () => { await deleteStudent(s.id, teacher.uid); sfx.delete(); onReload() }) } }}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition"><Trash2 size={15} /></button>
                  </span>
                </div>
                <div className="mt-3 flex justify-center"><Avatar variant={s.avatar} color={s.avatarColor} size={64} /></div>
                <p className="mt-2 font-bold text-slate-800 dark:text-slate-100 truncate">{s.name}</p>
                <p className="text-xs text-slate-400 truncate">{s.parentName || '—'}</p>
                <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-sky-500 text-white text-xs font-bold px-3.5 py-1.5 shadow-md shadow-sky-500/30 active:scale-95 transition">
                  <Plus size={13} /> امنح نقاط
                </span>
              </div>
            )
          })}
        </div>
      )}

      {/* Award sheet — tapping a student opens award-points FIRST */}
      {awardStudent && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" onClick={() => setAwardStudent(null)}>
          <div className="relative w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 p-5 max-h-[88vh] overflow-y-auto animate-fade-up" onClick={(e) => e.stopPropagation()}>
            {celebrate && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {['#7cc4e8', '#ffd54f', '#f48fb1', '#a5d8a7', '#b39ddb'].map((c, i) => (
                  <span key={i} className="confetti-piece" style={{ left: `${12 + i * 18}%`, backgroundColor: c, animationDelay: `${i * 0.06}s` }} />
                ))}
              </div>
            )}
            <div className="flex items-center justify-between">
              <div className="relative flex items-center gap-3">
                <Avatar variant={awardStudent.avatar} color={awardStudent.avatarColor} size={52} />
                <div>
                  <p className="font-bold text-lg text-slate-800 dark:text-slate-100">{awardStudent.name}</p>
                  <p key={monthPoints(awardStudent.id, events, month)} className="animate-pop text-sm text-sky-600 dark:text-sky-400 font-bold">{monthPoints(awardStudent.id, events, month)} نقطة هذا الشهر</p>
                </div>
                {floatBadge && (
                  <span key={floatBadge.key} className="animate-float-up pointer-events-none absolute -top-2 right-0 rounded-full bg-amber-400 text-white text-sm font-bold px-3 py-1 shadow-lg">
                    +{floatBadge.points}
                  </span>
                )}
              </div>
              <button onClick={() => setAwardStudent(null)} className="text-slate-400 p-1"><X size={20} /></button>
            </div>

            <p className="mt-5 font-semibold text-sm text-slate-600 dark:text-slate-300">امنح نقاط — اضغط على المهارة بقيمتها الثابتة</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {skills.map((sk, i) => {
                const st = skillStyle(sk.name, i)
                const Icon = st.icon
                const justAwarded = awardedSkill === sk.id
                return (
                  <div key={sk.id} className={`relative flex items-center gap-1 rounded-2xl ring-2 ${st.ring} bg-white dark:bg-slate-900 overflow-hidden shadow-sm active:scale-[0.98] transition`}>
                    <button onClick={() => handleAward(sk)} className="flex min-h-14 flex-1 items-center gap-2.5 py-3 px-3 text-right hover:bg-sky-50 dark:hover:bg-sky-900/30 transition">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${st.chip}`}><Icon size={18} /></span>
                      <span className="min-w-0">
                        <span className="block font-bold text-sm truncate">{sk.name}</span>
                        <span className="text-xs text-sky-600 dark:text-sky-400 font-bold">+{sk.points} نقاط</span>
                      </span>
                      {justAwarded && <span className="animate-star-pop mr-auto flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white"><Check size={14} /></span>}
                    </button>
                    <button onClick={() => handleAward(sk, true)} title="خصم" aria-label={`خصم نقاط ${sk.name}`} className="px-2.5 py-3 text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 border-r border-slate-100 dark:border-slate-800"><Minus size={16} /></button>
                  </div>
                )
              })}
            </div>
            {skills.length === 0 && <p className="text-sm text-slate-400 mt-2">لا توجد مهارات بعد — أضفها من تبويب المهارات.</p>}

            <div className="mt-5">
              <p className="font-semibold text-sm text-slate-600 dark:text-slate-300">آخر النقاط</p>
              <div className="mt-2 space-y-1.5">
                {studentEvents(awardStudent.id).map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm">
                    <span>{ev.skillName} <span className={ev.points >= 0 ? 'text-sky-600 font-bold' : 'text-red-500 font-bold'}>{ev.points > 0 ? `+${ev.points}` : ev.points}</span> · {ev.date}</span>
                    <button onClick={() => handleUndo(ev)} title="تراجع" className="text-slate-400 hover:text-red-500 flex items-center gap-1 text-xs"><Undo2 size={14} /> تراجع</button>
                  </div>
                ))}
                {studentEvents(awardStudent.id).length === 0 && <p className="text-xs text-slate-400">لا نقاط بعد هذا الشهر.</p>}
              </div>
            </div>

            <div className="mt-5 flex gap-2">
              <button onClick={() => { setAwardStudent(null); sfx.tap() }} className="flex-1 rounded-2xl bg-slate-100 dark:bg-slate-800 py-2.5 text-sm font-semibold">إغلاق</button>
              <EditStudentButton student={awardStudent} teacherId={teacher.uid} onDone={onReload} />
            </div>
            <p className="mt-3 text-center text-xs text-slate-400 flex items-center justify-center gap-1"><Award size={12} /> اضغط على الطالب مرة أخرى في أي وقت لمنحه نقاطاً جديدة.</p>
          </div>
        </div>
      )}
    </div>
  )
}

function AddStudentForm({ teacher, classId, onDone, onCancel }: { teacher: Teacher; classId: string; onDone: () => void; onCancel: () => void }) {
  const [name, setName] = useState('')
  const [parentName, setParentName] = useState('')
  const [phone, setPhone] = useState('')
  const [countryCode, setCountryCode] = useState('20')
  const [avatar, setAvatar] = useState(() => randomAvatar())
  const [color, setColor] = useState(AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)])
  const [busy, setBusy] = useState(false)

  return (
    <form
      className="rounded-2xl bg-white dark:bg-slate-900 p-4 ring-1 ring-slate-200 dark:ring-slate-800 space-y-3 animate-fade-up"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim()) return
        setBusy(true)
        await safe(async () => {
          await createStudent(teacher.uid, {
            classId, name: name.trim(), avatar, avatarColor: color,
            parentName: parentName.trim(), parentPhone: phone ? normalizePhone(phone, countryCode) : '', countryCode,
          })
          sfx.save()
          onDone()
        })
        setBusy(false)
      }}
    >
      <p className="font-bold">إضافة طالب</p>
      <div className="flex items-center gap-3">
        <Avatar variant={avatar} color={color} size={64} />
        <div>
          <p className="text-sm font-semibold">شخصية الطالب</p>
          <p className="text-xs text-slate-400">تُختار عشوائياً لكل طالب.</p>
          <button type="button" onClick={() => { setAvatar(randomAvatar()); setColor(AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]); sfx.tap() }} className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-sky-100 dark:bg-sky-900/40 text-sky-600 dark:text-sky-300 text-xs font-bold px-3 py-1.5 active:scale-95 transition"><Dices size={14} /> شخصية أخرى</button>
        </div>
      </div>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الطالب *" required className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-sky-400" />
      <input value={parentName} onChange={(e) => setParentName(e.target.value)} placeholder="اسم ولي الأمر" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-sky-400" />
      <div className="flex gap-2">
        <input value={countryCode} onChange={(e) => setCountryCode(e.target.value.replace(/\D/g, ''))} placeholder="20" dir="ltr" className="w-20 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-sky-400" aria-label="كود الدولة" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="هاتف ولي الأمر (واتساب)" dir="ltr" className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-sky-400" />
      </div>
      <p className="text-xs text-slate-400">أدخل كود الدولة (مثال: 20 لمصر، 966 للسعودية، 1 لأمريكا) ثم الرقم — يُحفظ بالصيغة الدولية ليعمل رابط واتساب في كل الدول.</p>
      <div className="flex gap-2">
        <button disabled={busy} className="rounded-xl bg-sky-500 text-white px-4 py-2 text-sm font-bold flex items-center gap-1"><Plus size={16} /> إضافة الطالب</button>
        <button type="button" onClick={onCancel} className="rounded-xl px-4 py-2 text-sm text-slate-500">إلغاء</button>
      </div>
    </form>
  )
}

function EditStudentButton({ student, teacherId, onDone }: { student: Student; teacherId: string; onDone: () => void }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(student.name)
  const [phone, setPhone] = useState(student.parentPhone ?? '')
  const [avatar, setAvatar] = useState(student.avatar)
  const [color, setColor] = useState(student.avatarColor)
  if (!editing) {
    return <button onClick={() => setEditing(true)} className="flex-1 rounded-2xl ring-1 ring-sky-200 dark:ring-sky-800 text-sky-600 py-2.5 text-sm font-semibold">تعديل بيانات الطالب</button>
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4" onClick={() => setEditing(false)}>
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <p className="font-bold">تعديل بيانات الطالب</p>
        <div className="flex items-center gap-3">
          <Avatar variant={avatar} color={color} size={56} />
          <button type="button" onClick={() => { setAvatar(randomAvatar()); sfx.tap() }} className="inline-flex items-center gap-1 rounded-full bg-sky-100 dark:bg-sky-900/40 text-sky-600 dark:text-sky-300 text-xs font-bold px-3 py-1.5 active:scale-95 transition"><Dices size={14} /> شخصية عشوائية جديدة</button>
        </div>
        <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm outline-none" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" placeholder="هاتف ولي الأمر" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm outline-none" />
        <div className="flex gap-2">
          <button onClick={async () => { await safe(async () => { await updateStudent(student.id, { name: name.trim(), parentPhone: phone ? normalizePhone(phone, student.countryCode ?? '20') : '', avatar, avatarColor: color }); sfx.save(); setEditing(false); onDone() }) }} className="flex-1 rounded-xl bg-sky-500 text-white py-2 text-sm font-bold">حفظ</button>
          <button onClick={async () => { if (confirm(`حذف الطالب "${student.name}" نهائياً؟ سيتم حذف نقاطه وسجلات حضوره أيضاً.`)) { await safe(async () => { await deleteStudent(student.id, teacherId); sfx.delete(); setEditing(false); onDone() }) } }} className="rounded-xl bg-red-50 dark:bg-red-900/20 text-red-500 px-4 py-2 text-sm font-bold">حذف</button>
        </div>
      </div>
    </div>
  )
}
