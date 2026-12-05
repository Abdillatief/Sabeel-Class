import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  Check, CheckSquare, ChevronDown, Dices, Download, EllipsisVertical, Pencil, Plus, RotateCcw,
  Search, Settings2, Trash2, Undo2, Upload, UserPlus, Users, X,
} from 'lucide-react'
import { AVATAR_COLORS, type PointEvent, type SabeelClass, type Skill, type Student, type Teacher } from '../types'
import { AvatarPicker, avatarFigure, avatarScene, randomAvatar } from './Avatar'
import { StudentDialog, type AwardInput } from './StudentDialog'
import { ClassArt } from './SkillArt'
import { DisplaySettings } from './DisplaySettings'
import { totalsByStudent } from '../lib/points'
import { FX, fxForSkill, type FxId } from '../lib/skillFx'
import { useDisplayPrefs } from '../lib/prefs'
import { dateKey, downloadTextFile, monthKey, normalizePhone } from '../lib/utils'
import { sfx } from '../lib/sound'
import { notifyError, safe } from '../lib/errors'
import { awardPointsBatch, createClass, createStudent, deleteClass, deletePointEvent, deletePointEvents, renameClass } from '../services/store'

// Three ways to celebrate. One is picked per award (never the same twice in a
// row for the same student), so a class does not clap in perfect unison.
const CHEERS = [
  { cls: 'animate-cheer-jump', emoji: '✨' },
  { cls: 'animate-cheer-clap', emoji: '👏' },
  { cls: 'animate-cheer-hop', emoji: '🎉' },
] as const

interface Props {
  teacher: Teacher
  classes: SabeelClass[]
  students: Student[]
  skills: Skill[]
  events: PointEvent[]
  onReload: () => void
  onEventsChange: (updater: (prev: PointEvent[]) => PointEvent[]) => void
}

type Target = { kind: 'class' } | { kind: 'student'; student: Student }

interface Toast {
  key: number
  label: string
  names: string
  points: number
  ids: string[]
}

export function PointsBoard({ teacher, classes, students, skills, events, onReload, onEventsChange }: Props) {
  const { prefs, update } = useDisplayPrefs()
  const [classId, setClassId] = useState(classes[0]?.id ?? '')
  const [search, setSearch] = useState('')
  const [target, setTarget] = useState<Target | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [classesOpen, setClassesOpen] = useState(false)
  const [classesClosing, setClassesClosing] = useState(false)
  const classesTimer = useRef<number | null>(null)
  const closingRef = useRef(false)
  const [selectMode, setSelectMode] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [toast, setToast] = useState<Toast | null>(null)
  const [burst, setBurst] = useState<{ key: number; points: number; skill: string; fx: FxId } | null>(null)
  const [reaction, setReaction] = useState<Record<string, { key: number; up: boolean; cheer: number }>>({})
  const knownEvents = useRef<Set<string> | null>(null)
  const lastCheer = useRef<Record<string, number>>({})
  const reactionTimer = useRef<number | null>(null)
  const [busy, setBusy] = useState(false)
  const cancelled = useRef<Set<string>>(new Set())

  const month = monthKey()
  const activeClass = classes.find((c) => c.id === classId) ?? classes[0]

  useEffect(() => {
    if (classes.length > 0 && !classes.some((c) => c.id === classId)) setClassId(classes[0].id)
  }, [classes, classId])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 5200)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!burst) return
    const timer = window.setTimeout(() => setBurst(null), 2800)
    return () => window.clearTimeout(timer)
  }, [burst])

  // A student who just earned points cheers, one who lost points sulks. The
  // event list drives it, so it also reacts to awards made from the student
  // dialog and to points arriving from another device. History is ignored: an
  // event only counts when it was written moments ago.
  useEffect(() => {
    if (!knownEvents.current) {
      knownEvents.current = new Set(events.map((e) => e.id))
      return
    }
    const known = knownEvents.current
    const fresh: Record<string, { key: number; up: boolean; cheer: number }> = {}
    for (const e of events) {
      if (known.has(e.id)) continue
      known.add(e.id)
      if (Date.now() - e.createdAt > 20000) continue
      const current = fresh[e.studentId]
      if (!current || e.createdAt >= current.key) {
        const previous = lastCheer.current[e.studentId]
        let pick = Math.floor(Math.random() * CHEERS.length)
        if (pick === previous) pick = (pick + 1) % CHEERS.length
        lastCheer.current[e.studentId] = pick
        fresh[e.studentId] = { key: e.createdAt, up: e.points > 0, cheer: pick }
      }
    }
    if (Object.keys(fresh).length === 0) return
    setReaction((prev) => ({ ...prev, ...fresh }))
    if (reactionTimer.current) window.clearTimeout(reactionTimer.current)
    reactionTimer.current = window.setTimeout(() => {
      setReaction((prev) => {
        const next = { ...prev }
        for (const id of Object.keys(fresh)) delete next[id]
        return next
      })
      reactionTimer.current = null
    }, 2400)
  }, [events])

  useEffect(() => () => {
    if (classesTimer.current) window.clearTimeout(classesTimer.current)
    if (reactionTimer.current) window.clearTimeout(reactionTimer.current)
  }, [])

  // The drawer stays mounted for the length of its slide-out, then unmounts.
  function openClasses() {
    if (classesTimer.current) { window.clearTimeout(classesTimer.current); classesTimer.current = null }
    closingRef.current = false
    setClassesClosing(false)
    setClassesOpen(true)
  }

  function closeClasses() {
    if (closingRef.current) return
    closingRef.current = true
    setClassesClosing(true)
    classesTimer.current = window.setTimeout(() => {
      setClassesOpen(false)
      setClassesClosing(false)
      closingRef.current = false
      classesTimer.current = null
    }, 170)
  }

  // While the drawer is open the page behind it must not scroll, Esc must
  // close it (with its slide-out), and a jump to desktop closes it at once.
  useEffect(() => {
    if (!classesOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeClasses() }
    const desktop = window.matchMedia('(min-width: 1024px)')
    const onDesktop = () => {
      if (!desktop.matches) return
      closingRef.current = false
      setClassesOpen(false)
      setClassesClosing(false)
    }

    window.addEventListener('keydown', onKey)
    desktop.addEventListener('change', onDesktop)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
      desktop.removeEventListener('change', onDesktop)
    }
  }, [classesOpen])

  const allClassStudents = useMemo(
    () => students.filter((s) => s.classId === (activeClass?.id ?? '')),
    [students, activeClass],
  )

  // One pass over the history per change, then a lookup per card: on a phone
  // this turned every board render from "scan history per student" into O(1).
  const totals = useMemo(() => totalsByStudent(events, month), [events, month])
  const showTotal = prefs.bubble === 'total'

  const classStudents = useMemo(() => {
    const withPoints = allClassStudents.map((s) => {
      const t = totals.get(s.id)
      return { student: s, pts: (showTotal ? t?.total : t?.month) ?? 0 }
    })
    const q = search.trim().toLowerCase()
    const filtered = q ? withPoints.filter((r) => r.student.name.toLowerCase().includes(q)) : withPoints
    if (prefs.order === 'points') filtered.sort((a, b) => b.pts - a.pts || a.student.name.localeCompare(b.student.name, 'ar'))
    else filtered.sort((a, b) => a.student.name.localeCompare(b.student.name, 'ar'))
    return filtered
  }, [allClassStudents, totals, showTotal, prefs.order, search])

  const classPts = useMemo(
    () => allClassStudents.reduce((sum, s) => {
      const t = totals.get(s.id)
      return sum + ((showTotal ? t?.total : t?.month) ?? 0)
    }, 0),
    [allClassStudents, totals, showTotal],
  )

  // Points update on screen immediately, then save in one batch. A failed
  // write rolls the whole batch back so the board never lies.
  async function award({ skillId, skillName, points, note, targets }: AwardInput) {
    if (!activeClass || targets.length === 0) return
    const now = Date.now()
    const temps: PointEvent[] = targets.map((t, i) => ({
      id: `tmp-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      teacherId: teacher.uid, studentId: t.id, classId: activeClass.id,
      skillId, skillName, points, month, date: dateKey(), createdAt: now, note,
    }))
    onEventsChange((prev) => [...prev, ...temps])
    const names = targets.length === 1
      ? targets[0].name
      : targets.length === 2
        ? `${targets[0].name} و${targets[1].name}`
        : `${targets[0].name} و${targets.length - 1} آخرين`
    setToast({ key: now, label: skillName, names, points, ids: temps.map((t) => t.id) })
    const fx = fxForSkill(skillName, points)
    // A prize for points given; a deduction keeps its own low cue.
    if (points > 0) sfx.skill()
    else sfx.deduct()
    // Every skill plays its own effect; only positive points throw paper bits.
    setBurst({ key: now, points, skill: skillName, fx: fx.id })

    try {
      const ids = await awardPointsBatch(teacher.uid, targets.map((t) => ({
        studentId: t.id, classId: activeClass.id, skillId, skillName, points, month, date: dateKey(), note,
      })))
      const cancelledIds: string[] = []
      ids.forEach((id, i) => {
        const tempId = temps[i].id
        if (cancelled.current.has(tempId)) {
          cancelled.current.delete(tempId)
          cancelledIds.push(id)
          return
        }
        onEventsChange((prev) => prev.map((e) => (e.id === tempId ? { ...e, id } : e)))
        // Undo must target the saved document, not the temp id.
        setToast((t) => (t && t.ids.includes(tempId) ? { ...t, ids: t.ids.map((x) => (x === tempId ? id : x)) } : t))
      })
      if (cancelledIds.length > 0) await deletePointEvents(cancelledIds)
    } catch (e) {
      const tempIds = new Set(temps.map((t) => t.id))
      onEventsChange((prev) => prev.filter((e) => !tempIds.has(e.id)))
      setToast(null)
      notifyError(e)
    }
  }

  async function undoEvent(ev: PointEvent) {
    onEventsChange((prev) => prev.filter((e) => e.id !== ev.id))
    sfx.delete()
    if (ev.id.startsWith('tmp-')) {
      cancelled.current.add(ev.id)
      return
    }
    try {
      await deletePointEvent(ev.id)
    } catch (e) {
      onEventsChange((prev) => [...prev, ev].sort((a, b) => a.createdAt - b.createdAt))
      notifyError(e)
    }
  }

  function undoToast() {
    if (!toast) return
    const ids = new Set(toast.ids)
    onEventsChange((prev) => prev.filter((e) => !ids.has(e.id)))
    const saved: string[] = []
    for (const id of ids) {
      if (id.startsWith('tmp-')) cancelled.current.add(id)
      else saved.push(id)
    }
    if (saved.length > 0) void deletePointEvents(saved).catch(() => { /* best effort */ })
    setToast(null)
    sfx.delete()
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
        if (students.some((s) => s.classId === activeClass.id && s.name === name)) continue
        await createStudent(teacher.uid, {
          classId: activeClass.id,
          name,
          avatar: randomAvatar(),
          avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
          parentName: parts[2] || '',
          parentPhone: parts[1] ? normalizePhone(parts[1], '20') : '',
          countryCode: '20',
        })
        added++
      }
      setImportText('')
      setImportOpen(false)
      sfx.save()
      onReload()
      window.dispatchEvent(new CustomEvent('sabeel-notice', { detail: { message: `تمت إضافة ${added} طالب.` } }))
    })
    setBusy(false)
  }

  function exportCsv() {
    if (!activeClass) return
    const rows = [['الاسم', 'نقاط الشهر', 'إجمالي النقاط', 'هاتف ولي الأمر']]
    for (const s of allClassStudents) {
      const t = totals.get(s.id)
      rows.push([s.name, String(t?.month ?? 0), String(t?.total ?? 0), s.parentPhone ?? ''])
    }
    downloadTextFile(
      `sabeel-${activeClass.name}-${month}.csv`,
      rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n'),
    )
    sfx.save()
  }

  async function resetMonth() {
    if (!activeClass) return
    const victims = events.filter((e) => e.classId === activeClass.id && e.month === month)
    if (victims.length === 0) {
      window.dispatchEvent(new CustomEvent('sabeel-notice', { detail: { message: 'لا توجد نقاط هذا الشهر.' } }))
      return
    }
    if (!confirm(`تصفير نقاط شهر ${month} لحلقة "${activeClass.name}"؟ سيتم حذف ${victims.length} نقطة نهائيًا.`)) return
    onEventsChange((prev) => prev.filter((e) => !(e.classId === activeClass.id && e.month === month)))
    for (const ev of victims) {
      if (!ev.id.startsWith('tmp-')) await safe(async () => { await deletePointEvent(ev.id) })
    }
    sfx.delete()
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    sfx.tap()
  }

  const bubbleOn = prefs.bubble !== 'hidden'

  return (
    <>
    <div className="flex items-start gap-4">
      <aside className="sticky top-24 hidden w-48 shrink-0 lg:block">
        <div className="animate-fade-up rounded-xl border border-slate-200/80 bg-white p-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-1 flex items-center justify-between border-b border-slate-100 px-1.5 pb-2 dark:border-slate-800">
            <p className="text-[11px] font-semibold text-slate-400">الحلقات</p>
          </div>
          <ClassList
            teacherId={teacher.uid}
            classes={classes}
            students={students}
            activeId={activeClass?.id ?? ''}
            onPick={(id) => { setClassId(id); setSelected(new Set()); sfx.tap() }}
            onCreated={(id) => { setClassId(id); onReload() }}
          />
        </div>
      </aside>

      <div className="min-w-0 flex-1 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => { openClasses(); sfx.tap() }}
          className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white/70 px-2.5 py-1.5 text-xs font-semibold text-slate-700 lg:hidden dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200"
        >
          <Users size={13} className="text-slate-400" />
          <span className="max-w-24 truncate">{activeClass?.name ?? 'الحلقات'}</span>
          <ChevronDown size={13} className="text-slate-400" />
        </button>

        <div className="mr-auto flex items-center gap-1.5">
          <div className="relative hidden sm:block">
            <Search size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search} onChange={(e) => setSearch(e.target.value)} placeholder="بحث"
              className="w-36 rounded-lg border border-slate-200 bg-white py-1.5 pl-2 pr-7 text-xs outline-none focus:border-slate-400 dark:border-slate-800 dark:bg-slate-900"
            />
          </div>
          <button
            onClick={() => { setAddOpen(true); sfx.tap() }}
            className="flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            <UserPlus size={14} /> <span className="hidden sm:inline">إضافة</span>
          </button>
          <div className="relative">
            <button
              onClick={() => { setMenuOpen((o) => !o); sfx.tap() }}
              aria-label="خيارات"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:text-slate-800 dark:border-slate-800 dark:text-slate-400"
            >
              <EllipsisVertical size={15} />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                <div className="animate-menu-in absolute left-0 top-full z-40 mt-1.5 w-48 rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  {[
                    { label: 'إضافة طالب', icon: UserPlus, run: () => setAddOpen(true) },
                    { label: 'استيراد', icon: Upload, run: () => setImportOpen(true) },
                    { label: 'تصدير CSV', icon: Download, run: exportCsv },
                    { label: 'تحديد طلاب', icon: CheckSquare, run: () => { setSelectMode(true); setSelected(new Set()) } },
                    { label: 'إعدادات العرض', icon: Settings2, run: () => setSettingsOpen(true) },
                  ].map((item) => {
                    const Icon = item.icon
                    return (
                      <button
                        key={item.label}
                        onClick={() => { setMenuOpen(false); item.run(); sfx.tap() }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-right text-xs text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Icon size={13} className="text-slate-400" /> {item.label}
                      </button>
                    )
                  })}
                  <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                  <button
                    onClick={async () => {
                      setMenuOpen(false)
                      const n = prompt('اسم الحلقة:', activeClass?.name ?? '')
                      if (n) await safe(async () => { if (activeClass) { await renameClass(activeClass.id, n); onReload() } })
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-right text-xs text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Pencil size={13} className="text-slate-400" /> اسم الحلقة
                  </button>
                  <button
                    onClick={() => { setMenuOpen(false); void resetMonth() }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-right text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <RotateCcw size={13} /> تصفير الشهر
                  </button>
                  <button
                    onClick={async () => {
                      setMenuOpen(false)
                      if (!activeClass) return
                      if (!confirm(`حذف حلقة "${activeClass.name}"؟ الطلاب والنقاط تبقى في قاعدة البيانات.`)) return
                      await safe(async () => { await deleteClass(activeClass.id); sfx.delete(); onReload() })
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-right text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 size={13} /> حذف الحلقة
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="relative sm:hidden">
        <Search size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search} onChange={(e) => setSearch(e.target.value)} placeholder="بحث"
          className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-2 pr-7 text-xs outline-none focus:border-slate-400 dark:border-slate-800 dark:bg-slate-900"
        />
      </div>

      {!activeClass ? (
        <div className="mx-auto max-w-xs rounded-xl border border-dashed border-sky-200 bg-white/55 p-4 dark:border-slate-700 dark:bg-slate-900/50">
          <ClassList
            teacherId={teacher.uid}
            classes={classes}
            students={students}
            activeId=""
            onPick={() => {}}
            onCreated={(id) => { setClassId(id); onReload() }}
          />
        </div>
      ) : classStudents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-sky-200 bg-white/55 p-10 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <p className="text-sm text-slate-500">{search ? 'لا نتائج' : 'لا يوجد طلاب'}</p>
          {!search && (
            <button onClick={() => setAddOpen(true)} className="mt-3 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900">إضافة طالب</button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {!search && (
            <button
              onClick={() => { setTarget({ kind: 'class' }); sfx.tap() }}
              className="animate-enter relative flex min-h-[196px] flex-col justify-end overflow-hidden rounded-2xl bg-gradient-to-b from-sky-400 via-sky-500 to-indigo-600 p-2 text-center text-white shadow-md transition-all duration-150 hover:-translate-y-1 hover:shadow-lg"
            >
              {/* A soft light from the corner so the class tile reads as one drawn scene. */}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_28%_6%,rgba(255,255,255,0.5),transparent_56%)]"
              />
              {bubbleOn && (
                <span
                  key={classPts}
                  className="animate-pop gloss-chip absolute left-2 top-2 flex min-w-9 items-center justify-center rounded-full bg-white/30 px-2 py-0.5 text-[13px] font-extrabold tabular-nums text-white shadow-[0_5px_12px_-5px_rgba(15,23,42,0.55)] ring-1 ring-inset ring-white/50"
                >
                  {classPts}
                </span>
              )}
              <span
                aria-hidden
                className="pointer-events-none absolute bottom-[36px] left-1/2 h-2.5 w-20 -translate-x-1/2 rounded-full bg-indigo-900/25 blur-[2px]"
              />
              <span className={`relative mx-auto block pb-1 ${target ? 'stand-still' : 'animate-stand'}`}>
                <ClassArt size={Math.round(prefs.avatarSize * 1.75)} />
              </span>
              <span className="relative z-10 mx-auto max-w-full truncate rounded-lg bg-white/20 px-2 py-1 text-[11px] font-bold">
                الصف بأكمله · {allClassStudents.length} طالب
              </span>
            </button>
          )}

          {classStudents.map(({ student: s, pts }, i) => {
            const picked = selected.has(s.id)
            const scene = avatarScene(s.avatar)
            const react = reaction[s.id]
            return (
              <button
                key={s.id}
                // Cards arrive one after another when the class changes.
                style={{
                  animationDelay: `${Math.min(i, 12) * 18}ms`,
                  backgroundColor: scene,
                  backgroundImage: `radial-gradient(circle at 30% 4%, rgba(255,255,255,0.85), transparent 58%), linear-gradient(180deg, ${scene} 0%, ${scene} 64%, rgba(15,23,42,0.14) 100%)`,
                }}
                onClick={() => { if (selectMode) toggleSelect(s.id); else { setTarget({ kind: 'student', student: s }); sfx.tap() } }}
                className={`group animate-enter relative flex min-h-[196px] flex-col justify-end overflow-hidden rounded-2xl p-2 pb-1 text-center shadow-sm transition-all duration-150 hover:-translate-y-1 hover:shadow-lg ${
                  picked ? 'ring-2 ring-sky-500' : 'ring-1 ring-black/5 dark:ring-white/10'
                }`}
              >
                {bubbleOn && (
                  <span
                    key={pts}
                    aria-label={`${pts} نقطة`}
                    className={`animate-pop gloss-chip absolute left-2 top-2 flex min-w-9 items-center justify-center rounded-full px-2 py-0.5 text-[13px] font-extrabold tabular-nums text-white ring-1 ring-inset ring-white/45 ${
                      pts < 0
                        ? 'bg-gradient-to-b from-rose-400 to-rose-600 shadow-[0_5px_12px_-5px_rgba(225,29,72,0.9)]'
                        : 'bg-gradient-to-b from-sky-400 to-sky-600 shadow-[0_5px_12px_-5px_rgba(2,132,199,0.9)]'
                    }`}
                  >
                    {pts}
                  </span>
                )}
                {selectMode && (
                  <span className={`absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
                    picked
                      ? 'border-sky-500 bg-sky-500 text-white'
                      : 'border-slate-300 bg-white text-transparent dark:border-slate-600 dark:bg-slate-900'
                  }`}>
                    <Check size={12} />
                  </span>
                )}
                {/* The student stands on the board, feet on the floor. */}
                <span className="pointer-events-none absolute inset-x-0 bottom-[36px] flex justify-center">
                  {/* An open profile panel stills the board: the student stands
                      upright while the teacher chooses the skill. */}
                  <span className={`block ${target ? 'stand-still' : 'animate-stand'}`} style={{ animationDelay: `${(i % 5) * 380}ms` }}>
                    <span
                      key={react?.key ?? 'calm'}
                      className={`block ${react ? (react.up ? CHEERS[react.cheer].cls : 'animate-sulk') : ''}`}
                    >
                      <img
                        src={avatarFigure(s.avatar)}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="w-auto"
                        style={{ height: Math.round(prefs.avatarSize * 2.5) }}
                      />
                    </span>
                  </span>
                </span>
                {react && (
                  <span
                    key={`emote-${react.key}`}
                    aria-hidden
                    className={`pointer-events-none absolute left-1/2 top-8 z-10 ml-5 text-base ${react.up ? 'animate-emote-up' : 'animate-emote-down'}`}
                  >
                    {react.up ? CHEERS[react.cheer].emoji : '💧'}
                  </span>
                )}
                <span
                  aria-hidden
                  className="pointer-events-none absolute bottom-[36px] left-1/2 h-2.5 w-16 -translate-x-1/2 rounded-full bg-slate-900/20 blur-[2px]"
                />
                <span className="relative z-10 mx-auto max-w-full truncate rounded-lg bg-white/75 px-2 py-1 text-[11px] font-bold text-slate-800">
                  {s.name}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {selectMode && (
        <div className="sticky bottom-3 z-40 rounded-xl border border-slate-800 bg-slate-900 p-2.5 text-white">
          <div className="flex items-center gap-2 text-[11px]">
            <span className="font-semibold">{selected.size} محدد</span>
            <button onClick={() => setSelected(new Set(allClassStudents.map((s) => s.id)))} className="rounded-md px-1.5 py-1 hover:bg-white/10">الكل</button>
            <button onClick={() => setSelected(new Set())} className="rounded-md px-1.5 py-1 hover:bg-white/10">مسح</button>
            <button onClick={() => { setSelectMode(false); setSelected(new Set()) }} className="mr-auto rounded-md px-1.5 py-1 hover:bg-white/10">إنهاء</button>
          </div>
          <div className="mt-1.5 flex gap-1 overflow-x-auto">
            {skills.map((sk) => (
              <button
                key={sk.id}
                disabled={selected.size === 0}
                onClick={() => {
                  void award({ skillId: sk.id, skillName: sk.name, points: sk.points, targets: allClassStudents.filter((s) => selected.has(s.id)) })
                }}
                className="shrink-0 rounded-md bg-white/10 px-2.5 py-1.5 text-[11px] hover:bg-white/20 disabled:opacity-40"
              >
                {sk.name}
              </button>
            ))}
          </div>
        </div>
      )}
      </div>
    </div>

      {classesOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={closeClasses}>
          <div className={`absolute inset-0 bg-slate-900/35 ${classesClosing ? 'animate-fade-out' : 'animate-fade-in'}`} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="الحلقات"
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className={`absolute inset-y-0 right-0 w-64 border-l border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-800 dark:bg-slate-900 ${classesClosing ? 'animate-side-out' : 'animate-side-in'}`}
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">الحلقات</p>
              <button onClick={closeClasses} aria-label="إغلاق" className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"><X size={16} /></button>
            </div>
            <ClassList
              teacherId={teacher.uid}
              classes={classes}
              students={students}
              activeId={activeClass?.id ?? ''}
              onPick={(id) => { setClassId(id); setSelected(new Set()); closeClasses(); sfx.tap() }}
              onCreated={(id) => { setClassId(id); onReload(); closeClasses() }}
            />
          </div>
        </div>
      )}

      {burst && <AwardBurst burst={burst} />}

      {toast && (
        <div className="fixed bottom-4 left-1/2 z-[55] w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2">
          <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${toast.points >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`} />
            <p className="min-w-0 flex-1 truncate text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-800 dark:text-slate-100">{toast.names}</span> · {toast.label} {toast.points > 0 ? `+${toast.points}` : toast.points}
            </p>
            <button onClick={undoToast} className="flex shrink-0 items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700 dark:text-sky-400">
              <Undo2 size={12} /> تراجع
            </button>
            <button onClick={() => setToast(null)} aria-label="إغلاق" className="shrink-0 text-slate-400 hover:text-slate-600"><X size={13} /></button>
          </div>
        </div>
      )}

      {target && activeClass && (
        <StudentDialog
          teacher={teacher}
          classStudents={allClassStudents}
          target={target}
          skills={skills}
          events={events}
          onAward={award}
          onUndo={undoEvent}
          onClose={() => setTarget(null)}
          onReload={onReload}
        />
      )}

      {settingsOpen && <DisplaySettings prefs={prefs} onChange={update} onClose={() => setSettingsOpen(false)} />}

      {addOpen && activeClass && (
        <AddStudentDialog
          teacher={teacher}
          classId={activeClass.id}
          onDone={() => { setAddOpen(false); onReload() }}
          onClose={() => setAddOpen(false)}
        />
      )}

      {importOpen && (
        <Modal title="استيراد" onClose={() => setImportOpen(false)}>
          <textarea
            value={importText} onChange={(e) => setImportText(e.target.value)} rows={6} dir="rtl"
            placeholder={'الاسم، الهاتف، ولي الأمر\nأحمد محمد، 01012345678، محمد'}
            className="w-full rounded-lg border border-slate-200 bg-transparent px-2.5 py-2 text-xs outline-none focus:border-slate-400 dark:border-slate-700"
          />
          <div className="mt-2 flex gap-2">
            <button disabled={busy} onClick={handleImport} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900">استيراد</button>
            <button onClick={() => setImportOpen(false)} className="px-2 py-1.5 text-xs text-slate-500">إلغاء</button>
          </div>
        </Modal>
      )}
    </>
  )
}

// A screen-wide cheer when points are awarded: a +N, a ring, and a handful of
// paper bits. It stays up for nearly three seconds so the number and the skill
// name can actually be read, and it never blocks the next tap.
function AwardBurst({ burst }: { burst: { key: number; points: number; skill: string; fx: FxId } }) {
  const fx = FX[burst.fx]
  const palette = [fx.color, '#fbbf24', '#34d399', '#f472b6', '#a78bfa']
  return (
    <div
      key={burst.key}
      className={`skill-fx fx-${burst.fx} pointer-events-none fixed inset-0 z-[60] overflow-hidden`}
      style={{ '--fx': fx.color } as CSSProperties}
    >
      <span className="fx-glow" />
      <span className="fx-ring" />
      <span className="fx-ring fx-ring-late" />
      <span className="fx-emblem" />
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="fx-ray" style={{ rotate: `${i * 45}deg` } as CSSProperties} />
      ))}
      <div className="award-pop relative z-10 flex flex-col items-center">
        <span className="fx-num tabular-nums">{burst.points > 0 ? `+${burst.points}` : burst.points}</span>
        <span className="fx-pill">{burst.skill}</span>
      </div>
      {burst.points > 0 && Array.from({ length: 14 }).map((_, i) => (
        <span
          key={i}
          className="burst-piece"
          style={{
            left: '50%',
            top: '48%',
            backgroundColor: palette[i % palette.length],
            animationDelay: `${(i % 6) * 25}ms`,
            '--dx': `${(i % 2 === 0 ? 1 : -1) * (18 + ((i * 17) % 90))}px`,
            '--dy': `${-50 - ((i * 23) % 110)}px`,
            '--rot': `${(i * 47) % 360}deg`,
          } as CSSProperties}
        />
      ))}
    </div>
  )
}

function ClassList({ teacherId, classes, students, activeId, onPick, onCreated }: {
  teacherId: string
  classes: SabeelClass[]
  students: Student[]
  activeId: string
  onPick: (id: string) => void
  onCreated: (id: string) => void
}) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  function startAdd() {
    setAdding(true)
    sfx.tap()
  }

  return (
    <div>
      <div className="min-h-0 space-y-0.5 overflow-y-auto">
        {classes.map((c, i) => {
          const count = students.filter((s) => s.classId === c.id).length
          const active = c.id === activeId
          return (
            <button
              key={c.id}
              onClick={() => onPick(c.id)}
              style={{ animationDelay: `${Math.min(i, 8) * 22}ms` }}
              className={`group flex w-full animate-fade-up items-center gap-2 rounded-lg px-2 py-2 text-right text-xs transition-all duration-150 active:scale-[0.99] ${
                active
                  ? 'bg-slate-900 font-semibold text-white shadow-sm dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                active ? 'bg-sky-300 dark:bg-sky-500' : 'bg-slate-300 group-hover:bg-slate-400 dark:bg-slate-600'
              }`} />
              <span className="min-w-0 flex-1 truncate">{c.name}</span>
              <span className={`rounded-md px-1.5 py-0.5 text-[10px] tabular-nums transition-colors ${
                active
                  ? 'bg-white/15 text-white/80 dark:bg-slate-900/10 dark:text-slate-600'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              }`}>
                {count}
              </span>
            </button>
          )
        })}
        {classes.length === 0 && <p className="px-2 py-3 text-center text-[11px] text-slate-400">لا حلقات</p>}
      </div>

      {adding ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!name.trim()) return
            setBusy(true)
            await safe(async () => {
              const id = await createClass(teacherId, name.trim())
              setName('')
              setAdding(false)
              sfx.save()
              onCreated(id)
            })
            setBusy(false)
          }}
          className="mt-1.5 flex animate-fade-up items-center gap-1 rounded-lg border border-slate-200 bg-slate-50/60 p-1 dark:border-slate-700 dark:bg-slate-800/50"
        >
          <input
            autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الحلقة"
            className="min-w-0 flex-1 bg-transparent px-1 py-0.5 text-[11px] outline-none placeholder:text-slate-400"
          />
          <button disabled={busy} aria-label="حفظ" className="rounded-md bg-slate-900 p-1 text-white transition-colors disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"><Check size={12} /></button>
          <button type="button" onClick={() => setAdding(false)} aria-label="إلغاء" className="rounded-md p-1 text-slate-400 transition-colors hover:text-slate-600"><X size={12} /></button>
        </form>
      ) : (
        <button
          onClick={startAdd}
          className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-200 py-1.5 text-[11px] text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <Plus size={12} /> حلقة جديدة
        </button>
      )}
    </div>
  )
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} dir="rtl" className="w-full max-w-sm rounded-t-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:rounded-xl animate-sheet-in">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</h3>
          <button onClick={onClose} aria-label="إغلاق" className="p-1 text-slate-400 hover:text-slate-600"><X size={15} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

function AddStudentDialog({ teacher, classId, onDone, onClose }: { teacher: Teacher; classId: string; onDone: () => void; onClose: () => void }) {
  const [name, setName] = useState('')
  const [parentName, setParentName] = useState('')
  const [avatar, setAvatar] = useState(() => randomAvatar())
  const [color, setColor] = useState(AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)])
  const [busy, setBusy] = useState(false)

  return (
    <Modal title="طالب جديد" onClose={onClose}>
      <form
        className="space-y-2.5"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!name.trim()) return
          setBusy(true)
          await safe(async () => {
            await createStudent(teacher.uid, {
              classId, name: name.trim(), avatar, avatarColor: color,
              parentName: parentName.trim(),
              parentPhone: '',
              countryCode: '20',
            })
            sfx.save()
            onDone()
          })
          setBusy(false)
        }}
      >
        <AvatarPicker value={avatar} onChange={setAvatar} />
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => { setAvatar(randomAvatar()); setColor(AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]); sfx.tap() }} className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 dark:text-slate-400">
            <Dices size={12} /> عشوائي
          </button>
        </div>
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الطالب" className="w-full rounded-lg border border-slate-200 bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-slate-400 dark:border-slate-700" />
        <input value={parentName} onChange={(e) => setParentName(e.target.value)} placeholder="ولي الأمر" className="w-full rounded-lg border border-slate-200 bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-slate-400 dark:border-slate-700" />
        <div className="flex gap-2 pt-1">
          <button disabled={busy} className="flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"><Plus size={13} /> إضافة</button>
          <button type="button" onClick={onClose} className="px-2 py-1.5 text-xs text-slate-500">إلغاء</button>
        </div>
      </form>
    </Modal>
  )
}
