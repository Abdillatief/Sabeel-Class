import { useMemo, useState } from 'react'
import { Check, Gift, Minus, Pencil, Plus, Undo2, UserRound, X } from 'lucide-react'
import { AVATAR_COLORS, type PointEvent, type Skill, type Student, type Teacher } from '../types'
import { AvatarPicker, avatarFigure, avatarScene } from './Avatar'
import { SkillArt } from './SkillArt'
import { monthPoints, signedPoints, sumPoints, totalPoints } from '../lib/points'
import { monthKey, parseNumberInput } from '../lib/utils'
import { fxOfSkill, type FxId } from '../lib/skillFx'
import { sfx } from '../lib/sound'
import { safe } from '../lib/errors'
import { moveStudentToTrash, updateStudent } from '../services/store'

export interface AwardInput {
  skillId: string
  skillName: string
  points: number
  note?: string
  /** the animation chosen for this skill, if the teacher picked one */
  fx?: FxId
  targets: Student[]
}

interface Props {
  teacher: Teacher
  classStudents: Student[]
  target: { kind: 'student'; student: Student } | { kind: 'class' }
  skills: Skill[]
  events: PointEvent[]
  onAward: (award: AwardInput) => void
  onUndo: (event: PointEvent) => void
  onEditEvent: (event: PointEvent, patch: { points: number; note: string }) => void
  onClose: () => void
  onReload: () => void
}

/** A point's value is a whole number from 1 to 50; its sign is the event's. */
const clampPointValue = (n: number) => Math.max(1, Math.min(50, Math.round(n) || 1))

type Tab = 'give' | 'redeem' | 'report' | 'customize'

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'give', label: 'منح' },
  { id: 'redeem', label: 'استبدال' },
  { id: 'report', label: 'التقرير' },
  { id: 'customize', label: 'تعديل' },
]

export function StudentDialog({ teacher, classStudents, target, skills, events, onAward, onUndo, onEditEvent, onClose, onReload }: Props) {
  const isClass = target.kind === 'class'
  const students = isClass ? classStudents : [target.student]
  const ids = useMemo(() => new Set(students.map((s) => s.id)), [students])
  const name = isClass ? 'الصف بأكمله' : target.student.name
  const scene = isClass ? '' : avatarScene(target.student.avatar)

  const month = monthKey()
  const targetEvents = useMemo(
    () => events.filter((e) => ids.has(e.studentId)).sort((a, b) => b.createdAt - a.createdAt),
    [events, ids],
  )
  const monthPts = isClass ? sumPoints(targetEvents, month) : monthPoints(target.student.id, events, month)
  const totalPts = isClass ? sumPoints(targetEvents) : totalPoints(target.student.id, events)

  const [tab, setTab] = useState<Tab>('give')
  const [kind, setKind] = useState<'positive' | 'negative'>('positive')
  const [note, setNote] = useState('')
  const [justAwarded, setJustAwarded] = useState<string | null>(null)

  const positive = skills.filter((s) => s.points > 0)
  const needsWork = skills.filter((s) => s.points < 0)
  const visibleSkills = kind === 'positive' ? positive : needsWork

  function award(skill: Skill) {
    onAward({
      skillId: skill.id,
      skillName: skill.name,
      points: skill.points,
      fx: skill.fx,
      note: note.trim() || undefined,
      targets: students,
    })
    setNote('')
    setJustAwarded(skill.id)
    // Close the panel so the board (and its skill effect) is what the
    // teacher sees next; the short delay keeps the tap feedback visible.
    window.setTimeout(onClose, 180)
  }

  return (
    <div className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-label={name}
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl animate-sheet-in"
      >
        <div className="shrink-0 border-b border-slate-100 px-4 pt-4 dark:border-slate-800 sm:px-5">
          <button onClick={onClose} aria-label="إغلاق" className="absolute left-3 top-3 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
            <X size={17} />
          </button>

          <div className="flex items-center gap-3">
            {isClass ? (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                <UserRound size={22} />
              </span>
            ) : (
              // The whole child stands here, breathing, while the skills are
              // picked — the same full-body figure as the board, not a cropped
              // face in a circle frame.
              <span
                className="relative flex h-[74px] w-16 shrink-0 items-end justify-center overflow-hidden rounded-xl ring-1 ring-black/5 dark:ring-white/10"
                style={{
                  backgroundImage: `radial-gradient(circle at 32% 4%, rgba(255,255,255,0.9), transparent 60%), linear-gradient(180deg, ${scene} 0%, ${scene} 72%, rgba(15,23,42,0.14) 100%)`,
                }}
              >
                <span aria-hidden className="pointer-events-none absolute bottom-1.5 h-1.5 w-8 rounded-full bg-slate-900/20 blur-[2px]" />
                <img
                  src={avatarFigure(target.student.avatar)}
                  alt=""
                  className="animate-stand relative mb-1 w-auto drop-shadow-[0_6px_5px_rgba(15,23,42,0.18)]"
                  style={{ height: 58 }}
                />
              </span>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-slate-800 dark:text-slate-100">{name}</h2>
              <p className="mt-0.5 text-[11px] text-slate-400">
                <span className="tabular-nums text-slate-600 dark:text-slate-300">{monthPts}</span> نقطة الشهر
                <span className="mx-1.5">·</span>
                <span className="tabular-nums">{totalPts}</span> إجمالي
              </p>
            </div>
          </div>

          <div className="mt-3 flex gap-4 overflow-x-auto">
            {TABS.filter((t) => !isClass || t.id === 'give').map((t) => (
              <button
                key={t.id}
                onClick={() => { setTab(t.id); sfx.tap() }}
                className={`relative shrink-0 pb-2 text-xs font-semibold transition-colors ${
                  tab === t.id ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
              >
                {t.label}
                {tab === t.id && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900 dark:bg-slate-100" />}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {tab === 'give' && (
            <div className="space-y-3">
              <div className="flex items-center gap-4 text-xs font-semibold">
                <button
                  onClick={() => { setKind('positive'); sfx.tap() }}
                  className={`pb-1 ${kind === 'positive' ? 'border-b-2 border-emerald-500 text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}
                >
                  إيجابي
                </button>
                <button
                  onClick={() => { setKind('negative'); sfx.tap() }}
                  className={`pb-1 ${kind === 'negative' ? 'border-b-2 border-rose-500 text-rose-600 dark:text-rose-400' : 'text-slate-400'}`}
                >
                  يحتاج عمل
                </button>
              </div>

              {visibleSkills.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400 dark:border-slate-700">
                  {kind === 'positive' ? 'لا توجد مهارات' : 'أضف مهارات «يحتاج عمل» من تبويب المهارات'}
                </p>
              ) : (
                <div className="grid grid-cols-4 gap-x-1 gap-y-3 sm:grid-cols-5">
                  {visibleSkills.map((sk) => {
                    const done = justAwarded === sk.id
                    const positive = sk.points > 0
                    const accent = fxOfSkill(sk).color
                    return (
                      <button
                        key={sk.id}
                        onClick={() => award(sk)}
                        className="group flex flex-col items-center gap-1.5 rounded-xl px-0.5 py-1 transition-transform duration-150 active:scale-95"
                      >
                        <span
                          className={`relative flex h-16 w-16 items-center justify-center rounded-full border bg-white transition-all duration-150 dark:bg-slate-900 ${
                            done
                              ? 'border-emerald-400 ring-4 ring-emerald-100 dark:ring-emerald-900/40'
                              : positive
                                ? 'border-slate-200 group-hover:-translate-y-0.5 group-hover:border-emerald-300 group-hover:shadow-md dark:border-slate-700 dark:group-hover:border-emerald-700'
                                : 'border-slate-200 group-hover:-translate-y-0.5 group-hover:border-rose-300 group-hover:shadow-md dark:border-slate-700 dark:group-hover:border-rose-800'
                          }`}
                        >
                          {/* A layer of this skill's own colour behind the art,
                              so the tile shows which animation it will play. */}
                          <span
                            aria-hidden
                            className="pointer-events-none absolute inset-0 rounded-full"
                            style={{ background: `radial-gradient(circle at 50% 118%, ${accent}2e, transparent 64%)` }}
                          />
                          <SkillArt name={sk.name} points={sk.points} size={40} />
                          {/* The value sits in its own layer under the art. */}
                          <span
                            className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full px-2 py-[1px] text-[10px] font-extrabold tabular-nums text-white ring-1 ring-white/50"
                            style={{ backgroundColor: accent, boxShadow: `0 4px 10px -6px ${accent}` }}
                          >
                            {signedPoints(sk.points)}
                          </span>
                          {done && <Check size={13} className="absolute -right-1 -top-1 rounded-full bg-emerald-500 p-0.5 text-white" />}
                        </span>
                        <span className="line-clamp-2 min-h-[2.1em] max-w-full text-center text-[11px] font-medium leading-tight text-slate-600 dark:text-slate-300">
                          {sk.name}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}

              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="ملاحظة (اختياري)"
                className="w-full rounded-lg border border-slate-200 bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-slate-400 dark:border-slate-800"
              />

              <RecentEvents
                title="آخر النقاط"
                events={targetEvents.slice(0, 6)}
                nameOf={isClass ? (id) => classStudents.find((s) => s.id === id)?.name ?? '' : undefined}
                onUndo={onUndo}
                onEdit={onEditEvent}
              />
            </div>
          )}

          {tab === 'redeem' && target.kind === 'student' && (
            <RedeemPanel
              available={monthPts}
              onRedeem={(points, reason) => {
                onAward({ skillId: 'redeem', skillName: 'استبدال مكافأة', points, note: reason, targets: [target.student] })
              }}
            />
          )}

          {tab === 'report' && (
            <ReportPanel
              events={targetEvents}
              month={month}
              monthPts={monthPts}
              totalPts={totalPts}
              onUndo={onUndo}
              onEdit={onEditEvent}
              nameOf={isClass ? (id) => classStudents.find((s) => s.id === id)?.name ?? '' : undefined}
            />
          )}

          {tab === 'customize' && target.kind === 'student' && (
            <CustomizePanel
              student={target.student}
              teacherId={teacher.uid}
              onReload={onReload}
              onClose={onClose}
            />
          )}
        </div>
      </div>
    </div>
  )
}

// One line of point history. The value itself is the edit button: tap it to
// correct the number or its note in place. Fixing a mistyped point used to
// mean undo + award again, which lost the original date.
function RecentEvents({ title, events, nameOf, onUndo, onEdit }: { title: string; events: PointEvent[]; nameOf?: (id: string) => string; onUndo: (e: PointEvent) => void; onEdit?: (e: PointEvent, patch: { points: number; note: string }) => void }) {
  const [editing, setEditing] = useState<{ id: string; value: string; note: string } | null>(null)

  if (events.length === 0) {
    return <p className="py-4 text-center text-xs text-slate-400">لا نقاط بعد</p>
  }

  function begin(ev: PointEvent) {
    setEditing((prev) => (prev?.id === ev.id ? null : { id: ev.id, value: String(Math.abs(ev.points)), note: ev.note ?? '' }))
    sfx.tap()
  }

  return (
    <div>
      <p className="mb-1 text-[11px] font-medium text-slate-400">{title}</p>
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {events.map((ev) => {
          const draft = editing?.id === ev.id ? editing : null
          const positive = ev.points > 0
          return (
            <div key={ev.id}>
              <div className="flex items-center gap-1.5 py-1.5 text-xs">
                <button
                  onClick={() => { if (onEdit) begin(ev) }}
                  disabled={!onEdit}
                  aria-label={`تعديل النقاط ${signedPoints(ev.points)}`}
                  className={`w-9 shrink-0 rounded-md py-1 text-center font-semibold tabular-nums ${
                    positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'
                  } ${draft ? 'bg-slate-100 dark:bg-slate-800' : onEdit ? 'hover:bg-slate-100 dark:hover:bg-slate-800' : ''}`}
                >
                  {signedPoints(ev.points)}
                </button>
                <span className="min-w-0 flex-1 truncate text-slate-600 dark:text-slate-300">
                  {ev.skillName}
                  {ev.note && <span className="text-slate-400"> · {ev.note}</span>}
                  {nameOf && <span className="text-slate-400"> · {nameOf(ev.studentId)}</span>}
                </span>
                <span className="shrink-0 text-[10px] tabular-nums text-slate-400">{ev.date.slice(8, 10)}/{ev.date.slice(5, 7)}</span>
                {onEdit && (
                  <button onClick={() => begin(ev)} aria-label="تعديل هذه النقطة" className="shrink-0 p-1 text-slate-300 hover:text-sky-500 dark:text-slate-600">
                    <Pencil size={13} />
                  </button>
                )}
                <button onClick={() => onUndo(ev)} aria-label="تراجع" title="حذف هذه النقطة" className="shrink-0 p-1 text-slate-300 hover:text-rose-500 dark:text-slate-600">
                  <Undo2 size={13} />
                </button>
              </div>

              {draft && onEdit && (
                <div className="mb-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-700 dark:bg-slate-950/40">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setEditing({ ...draft, value: String(clampPointValue(parseNumberInput(draft.value, 1) - 1)) })}
                      aria-label="أنقص النقاط"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 active:scale-95 dark:border-slate-700 dark:bg-slate-900"
                    >
                      <Minus size={14} />
                    </button>
                    <input
                      inputMode="numeric"
                      value={draft.value}
                      onChange={(e) => setEditing({ ...draft, value: e.target.value })}
                      aria-label="قيمة النقاط"
                      className="h-9 w-14 rounded-lg border border-slate-200 bg-white text-center text-xs tabular-nums outline-none focus:border-sky-400 dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      onClick={() => setEditing({ ...draft, value: String(clampPointValue(parseNumberInput(draft.value, 1) + 1)) })}
                      aria-label="زد النقاط"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 active:scale-95 dark:border-slate-700 dark:bg-slate-900"
                    >
                      <Plus size={14} />
                    </button>
                    <span className="text-[11px] text-slate-400">{positive ? 'نقطة إيجابية' : 'خصم'}</span>
                  </div>
                  <input
                    value={draft.note}
                    onChange={(e) => setEditing({ ...draft, note: e.target.value })}
                    placeholder="ملاحظة (اختياري)"
                    aria-label="ملاحظة النقطة"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-sky-400 dark:border-slate-700 dark:bg-slate-900"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        const n = clampPointValue(parseNumberInput(draft.value, Math.abs(ev.points)))
                        onEdit(ev, { points: positive ? n : -n, note: draft.note.trim() })
                        setEditing(null)
                      }}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white active:scale-95 dark:bg-slate-100 dark:text-slate-900"
                    >
                      حفظ
                    </button>
                    <button onClick={() => setEditing(null)} className="px-2 py-1.5 text-xs font-semibold text-slate-500">إلغاء</button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function RedeemPanel({ available, onRedeem }: { available: number; onRedeem: (points: number, reason: string) => void }) {
  const [value, setValue] = useState('5')
  const [reason, setReason] = useState('')
  const [done, setDone] = useState(false)
  const n = Math.max(1, Math.min(parseNumberInput(value, 5) || 1, Math.max(1, available)))

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500 dark:text-slate-400">
        الرصيد المتاح <b className="text-sm tabular-nums text-slate-800 dark:text-slate-100">{available}</b> نقطة
      </p>

      <div className="flex items-center gap-1.5">
        <button
          onClick={() => setValue(String(Math.max(1, n - 1)))}
          aria-label="أنقص النقاط"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 active:scale-95 dark:border-slate-800"
        >
          <Minus size={14} />
        </button>
        <input
          inputMode="numeric" value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label="عدد النقاط"
          className="h-9 w-14 rounded-lg border border-slate-200 bg-transparent px-2 text-center text-xs tabular-nums outline-none focus:border-slate-400 dark:border-slate-800"
        />
        <button
          onClick={() => setValue(String(Math.min(Math.max(1, available), n + 1)))}
          aria-label="زد النقاط"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 active:scale-95 dark:border-slate-800"
        >
          <Plus size={14} />
        </button>
        <input
          value={reason} onChange={(e) => setReason(e.target.value)} placeholder="سبب المكافأة (اختياري)"
          className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-transparent px-2.5 text-xs outline-none focus:border-slate-400 dark:border-slate-800"
        />
        <button
          disabled={available <= 0}
          onClick={() => { onRedeem(-n, reason.trim() || 'استبدال نقاط'); setReason(''); setDone(true); window.setTimeout(() => setDone(false), 1400) }}
          className="h-9 shrink-0 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900"
        >
          استبدال
        </button>
      </div>

      {done && <p className="text-xs text-emerald-600 dark:text-emerald-400">تم الاستبدال.</p>}
      {available <= 0 && <p className="text-xs text-slate-400">لا رصيد للاستبدال هذا الشهر.</p>}
      <p className="flex items-center gap-1 text-[11px] text-slate-400"><Gift size={12} /> تُخصم من الرصيد وتبقى في التقرير.</p>
    </div>
  )
}

function ReportPanel({ events, month, monthPts, totalPts, onUndo, onEdit, nameOf }: { events: PointEvent[]; month: string; monthPts: number; totalPts: number; onUndo: (e: PointEvent) => void; onEdit: (e: PointEvent, patch: { points: number; note: string }) => void; nameOf?: (id: string) => string }) {
  const monthEvents = events.filter((e) => e.month === month)
  const positive = monthEvents.filter((e) => e.points > 0).reduce((s, e) => s + e.points, 0)
  const negative = monthEvents.filter((e) => e.points < 0).reduce((s, e) => s + e.points, 0)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 divide-x divide-x-reverse divide-slate-100 rounded-lg border border-slate-200 py-2.5 dark:divide-slate-800 dark:border-slate-800">
        {[
          { label: 'الشهر', value: monthPts, tone: 'text-slate-900 dark:text-slate-100' },
          { label: 'الإجمالي', value: totalPts, tone: 'text-slate-600 dark:text-slate-300' },
          { label: 'إيجابي', value: positive, tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'خصومات', value: negative, tone: 'text-rose-500 dark:text-rose-400' },
        ].map((s) => (
          <div key={s.label} className="px-1 text-center">
            <p className={`text-sm font-semibold tabular-nums ${s.tone}`}>{s.value}</p>
            <p className="text-[10px] text-slate-400">{s.label}</p>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-slate-400">{monthEvents.length} نقطة هذا الشهر · {events.length} في السجل</p>
      <RecentEvents title="سجل النقاط — اضغط الرقم لتعديله" events={events.slice(0, 40)} nameOf={nameOf} onUndo={onUndo} onEdit={onEdit} />
    </div>
  )
}

function CustomizePanel({ student, teacherId, onReload, onClose }: { student: Student; teacherId: string; onReload: () => void; onClose: () => void }) {
  const [name, setName] = useState(student.name)
  const [parentName, setParentName] = useState(student.parentName ?? '')
  const [avatar, setAvatar] = useState(student.avatar)
  const [color, setColor] = useState(student.avatarColor)
  const [saved, setSaved] = useState(false)

  const field = 'w-full rounded-lg border border-slate-200 bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-slate-400 dark:border-slate-800'

  return (
    <div className="space-y-3">
      <AvatarPicker value={avatar} onChange={(v) => { setAvatar(v); sfx.tap() }} />
      <input value={name} onChange={(e) => setName(e.target.value)} aria-label="اسم الطالب" placeholder="اسم الطالب" className={field} />
      <input value={parentName} onChange={(e) => setParentName(e.target.value)} aria-label="ولي الأمر" placeholder="ولي الأمر" className={field} />
      <div className="flex flex-wrap gap-1.5">
        {AVATAR_COLORS.map((c) => (
          <button
            key={c}
            onClick={() => setColor(c)}
            aria-label={`لون ${c}`}
            style={{ backgroundColor: c }}
            className={`h-6 w-6 rounded-full ${color === c ? 'ring-2 ring-slate-700 ring-offset-2 dark:ring-slate-200 dark:ring-offset-slate-900' : 'ring-1 ring-black/5'}`}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          onClick={async () => {
            await safe(async () => {
              await updateStudent(student.id, {
                name: name.trim() || student.name,
                parentName: parentName.trim(),
                avatar, avatarColor: color,
              })
              sfx.save()
              setSaved(true)
              window.setTimeout(() => setSaved(false), 1500)
              onReload()
            })
          }}
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
        >
          حفظ
        </button>
        <button
          onClick={async () => {
            if (!confirm(`حذف الطالب "${student.name}"؟ سيُنقل هو ونقاطه وسجلات حضوره إلى سلة المحذوفات، وتقدر تسترجعه من «حسابي».`)) return
            await safe(async () => {
              await moveStudentToTrash(student, teacherId)
              sfx.delete()
              onClose()
              onReload()
              window.dispatchEvent(new CustomEvent('sabeel-notice', { detail: { message: 'تم النقل إلى سلة المحذوفات — يمكن الاسترجاع من «حسابي».' } }))
            })
          }}
          className="px-2 py-1.5 text-xs font-semibold text-rose-500 hover:text-rose-600"
        >
          حذف الطالب
        </button>
        {saved && <span className="flex items-center gap-1 text-[11px] text-emerald-600"><Check size={12} /> تم</span>}
      </div>
    </div>
  )
}
