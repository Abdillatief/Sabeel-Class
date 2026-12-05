import { useEffect, useState } from 'react'
import { Check, Minus, Pencil, Play, Plus, Sparkles, Trash2, TrendingDown, TrendingUp } from 'lucide-react'
import type { Skill, Teacher } from '../types'
import { SkillArt } from './SkillArt'
import { AwardBurst } from './SkillFxLayer'
import { signedPoints } from '../lib/points'
import { parseNumberInput } from '../lib/utils'
import { FX, FX_ORDER, fxOfSkill, type FxId } from '../lib/skillFx'
import { sfx } from '../lib/sound'
import { safe } from '../lib/errors'
import { createSkill, deleteSkill, updateSkill } from '../services/store'

// A skill's value is a whole number from 1 to 50; its sign decides whether it
// is a positive skill or a "needs work" one.
const clampValue = (n: number) => Math.max(1, Math.min(50, Math.round(n) || 1))

/** #rrggbb -> rgba(), for the soft colour layers behind each skill. */
function tint(hex: string, alpha: number) {
  const n = Number.parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

const field =
  'rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700 outline-none focus:border-sky-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'

const stepper =
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 active:scale-95 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'

interface Draft {
  id: string
  name: string
  value: string
  fx: FxId
}

// Positive skills raise a student's balance; "needs work" skills lower it.
// Both live in the same Firestore collection — the sign of `points` is what
// makes a skill negative, so nothing had to be migrated.
//
// Each skill is a small card: its drawing, the value in a layer under it, and
// the animation it plays. Tapping the card opens one editor with the name, a
// −/＋ stepper, the animation picker and a preview, so nothing is written to
// the database while the teacher is still typing.
export function SkillsTab({ teacher, skills, onReload }: { teacher: Teacher; skills: Skill[]; onReload: () => void }) {
  const [kind, setKind] = useState<'positive' | 'negative'>('positive')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [name, setName] = useState('')
  const [value, setValue] = useState('2')
  const [newFx, setNewFx] = useState<FxId>('spark')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)
  const [preview, setPreview] = useState<{ key: number; points: number; skill: string; fx: FxId } | null>(null)

  useEffect(() => {
    if (!preview) return
    const timer = window.setTimeout(() => setPreview(null), 3000)
    return () => window.clearTimeout(timer)
  }, [preview])

  const list = skills.filter((s) => (kind === 'positive' ? s.points > 0 : s.points < 0))
  const sign = kind === 'positive' ? 1 : -1
  const addValue = clampValue(parseNumberInput(value, 2))

  function switchKind(next: 'positive' | 'negative') {
    setKind(next)
    setDraft(null)
    setNewFx(next === 'negative' ? 'amaterasu' : 'spark')
    sfx.tap()
  }

  function openEditor(sk: Skill) {
    setDraft({ id: sk.id, name: sk.name, value: String(Math.abs(sk.points)), fx: fxOfSkill(sk).id })
    sfx.tap()
  }

  function stepValue(delta: number) {
    if (!draft) return
    setDraft({ ...draft, value: String(clampValue(parseNumberInput(draft.value, 1) + delta)) })
    sfx.tap()
  }

  /** Play this skill's animation in the same overlay the board uses. */
  function previewSkill(points: number, label: string, fx: FxId) {
    setPreview({ key: Date.now(), points, skill: label.trim() || 'مهارة', fx })
    sfx.skill()
  }

  async function saveDraft(sk: Skill) {
    if (!draft) return
    const nextName = draft.name.trim() || sk.name
    const nextPoints = (sk.points > 0 ? 1 : -1) * clampValue(parseNumberInput(draft.value, Math.abs(sk.points)))
    if (nextName === sk.name && nextPoints === sk.points && draft.fx === sk.fx) {
      setDraft(null)
      return
    }
    await safe(async () => {
      await updateSkill(sk.id, { name: nextName, points: nextPoints, fx: draft.fx })
      setDraft(null)
      setSaved(sk.id)
      window.setTimeout(() => setSaved(null), 1600)
      sfx.save()
      onReload()
    })
  }

  async function removeSkill(sk: Skill) {
    if (!confirm(`حذف مهارة "${sk.name}"؟`)) return
    await safe(async () => {
      await deleteSkill(sk.id)
      setDraft(null)
      sfx.delete()
      onReload()
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button
          onClick={() => switchKind('positive')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition active:scale-[0.99] ${
            kind === 'positive'
              ? 'border-emerald-200 bg-gradient-to-b from-emerald-50 to-white text-emerald-700 shadow-sm dark:border-emerald-800 dark:from-emerald-900/30 dark:to-slate-900 dark:text-emerald-300'
              : 'border-transparent bg-slate-100/70 text-slate-400 dark:bg-slate-800/60'
          }`}
        >
          <TrendingUp size={14} /> إيجابي
          <span className="rounded-full bg-white/70 px-1.5 text-[10px] tabular-nums dark:bg-slate-900/60">
            {skills.filter((s) => s.points > 0).length}
          </span>
        </button>
        <button
          onClick={() => switchKind('negative')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition active:scale-[0.99] ${
            kind === 'negative'
              ? 'border-rose-200 bg-gradient-to-b from-rose-50 to-white text-rose-600 shadow-sm dark:border-rose-900 dark:from-rose-900/30 dark:to-slate-900 dark:text-rose-300'
              : 'border-transparent bg-slate-100/70 text-slate-400 dark:bg-slate-800/60'
          }`}
        >
          <TrendingDown size={14} /> يحتاج عمل
          <span className="rounded-full bg-white/70 px-1.5 text-[10px] tabular-nums dark:bg-slate-900/60">
            {skills.filter((s) => s.points < 0).length}
          </span>
        </button>
      </div>

      <div className="space-y-2">
        {list.map((sk) => {
          const look = fxOfSkill(sk)
          const draftOpen = draft?.id === sk.id
          const current = draftOpen ? draft : null
          return (
            <div
              key={sk.id}
              className={`relative overflow-hidden rounded-2xl border bg-white transition-colors dark:bg-slate-900 ${
                draftOpen ? 'border-slate-300 shadow-sm dark:border-slate-600' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              {/* A colour wash from the skill's own animation, plus two small
                  sparkles: the cheerful layer behind the card content. */}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{ background: `linear-gradient(125deg, ${tint(look.color, 0.1)}, transparent 58%)` }}
              />
              <Sparkles
                size={46}
                aria-hidden
                className="pointer-events-none absolute -left-2 -top-2 opacity-[0.13]"
                style={{ color: look.color }}
              />

              <div className="relative flex items-center gap-3 px-3 py-3">
                <span className="relative shrink-0">
                  {/* The drawing */}
                  <span
                    className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl ring-1 ring-inset"
                    style={{
                      background: `radial-gradient(circle at 32% 4%, #ffffff 0%, ${tint(look.color, 0.16)} 66%, ${tint(look.color, 0.3)} 100%)`,
                      boxShadow: `0 6px 16px -12px ${look.color}`,
                    }}
                  >
                    <SkillArt name={sk.name} points={sk.points} size={36} />
                  </span>
                  {/* The value: its own layer, tucked under the drawing. */}
                  <span
                    className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full px-2 py-[1px] text-[11px] font-extrabold tabular-nums text-white ring-2 ring-white dark:ring-slate-900"
                    style={{ backgroundColor: look.color, boxShadow: `0 4px 10px -6px ${look.color}` }}
                  >
                    {signedPoints(sk.points)}
                  </span>
                </span>

                <button
                  onClick={() => (draftOpen ? setDraft(null) : openEditor(sk))}
                  aria-label={`تعديل مهارة ${sk.name}`}
                  aria-expanded={draftOpen}
                  className="flex min-w-0 flex-1 flex-col items-start gap-0.5 py-1 text-right"
                >
                  <span className="max-w-full truncate text-[13px] font-bold text-slate-800 dark:text-slate-100">{sk.name}</span>
                  <span className="flex items-center gap-1.5 text-[10px] text-slate-400">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: look.color }} />
                    حركة «{look.label}»
                  </span>
                </button>

                {saved === sk.id && <Check size={14} className="shrink-0 text-emerald-500" />}
                <button
                  onClick={() => previewSkill(sk.points, sk.name, look.id)}
                  aria-label={`تجربة حركة ${sk.name}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 active:scale-95 dark:border-slate-700 dark:bg-slate-900"
                >
                  <Play size={12} />
                </button>
                {/* The row itself is the edit button; this is only its cue. */}
                <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center text-slate-300 dark:text-slate-600">
                  <Pencil size={13} />
                </span>
              </div>

              {current && (
                <div className="relative space-y-3 border-t border-slate-100 bg-slate-50/70 px-3 py-3 dark:border-slate-800 dark:bg-slate-950/40">
                  <input
                    value={current.name}
                    onChange={(e) => setDraft({ ...current, name: e.target.value })}
                    aria-label="اسم المهارة"
                    placeholder="اسم المهارة"
                    className={`w-full ${field}`}
                  />
                  <div className="flex items-center gap-2">
                    <button onClick={() => stepValue(-1)} aria-label="أنقص النقاط" className={stepper}>
                      <Minus size={16} />
                    </button>
                    <input
                      inputMode="numeric"
                      value={current.value}
                      onChange={(e) => setDraft({ ...current, value: e.target.value })}
                      aria-label="قيمة النقاط"
                      className={`h-10 w-16 text-center tabular-nums ${field}`}
                    />
                    <button onClick={() => stepValue(1)} aria-label="زد النقاط" className={stepper}>
                      <Plus size={16} />
                    </button>
                    <span className="text-[11px] leading-tight text-slate-400">
                      {sk.points > 0 ? 'نقطة تُمنح في كل مرة' : 'نقطة تُخصم في كل مرة'}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">الحركة التي تظهر عند منح المهارة</p>
                    <FxPicker value={current.fx} onChange={(id) => setDraft({ ...current, fx: id })} />
                    <button
                      onClick={() => previewSkill((sk.points > 0 ? 1 : -1) * clampValue(parseNumberInput(current.value, Math.abs(sk.points))), current.name, current.fx)}
                      className="mt-1 flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 active:scale-95 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <Play size={11} /> معاينة الحركة
                    </button>
                  </div>

                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      onClick={() => saveDraft(sk)}
                      className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white active:scale-95 dark:bg-slate-100 dark:text-slate-900"
                    >
                      حفظ
                    </button>
                    <button onClick={() => setDraft(null)} className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-500">
                      إلغاء
                    </button>
                    <button
                      onClick={() => removeSkill(sk)}
                      className="mr-auto flex items-center gap-1 px-2 py-2 text-xs font-semibold text-rose-500 active:scale-95"
                    >
                      <Trash2 size={14} /> حذف
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
        {list.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400 dark:border-slate-700">
            {kind === 'positive' ? 'لا توجد مهارات بعد — أضف أول مهارة من الأسفل' : 'لا توجد مهارات «يحتاج عمل»'}
          </p>
        )}
      </div>

      <form
        className="relative space-y-2.5 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!name.trim()) return
          setBusy(true)
          await safe(async () => {
            await createSkill(teacher.uid, name, sign * addValue, newFx)
            setName('')
            setValue('2')
            sfx.save()
            onReload()
          })
          setBusy(false)
        }}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: `linear-gradient(125deg, ${tint(FX[newFx].color, 0.1)}, transparent 62%)` }}
        />
        <p className="relative flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
          <Sparkles size={12} style={{ color: FX[newFx].color }} /> مهارة جديدة
        </p>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={kind === 'positive' ? 'مثال: الخط' : 'مثال: عدم التركيز'}
          aria-label="اسم المهارة الجديدة"
          className={`relative w-full ${field}`}
        />
        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={() => { setValue(String(clampValue(parseNumberInput(value, 2) - 1))); sfx.tap() }}
            aria-label="أنقص النقاط"
            className={stepper}
          >
            <Minus size={16} />
          </button>
          <input
            inputMode="numeric"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-label="قيمة النقاط"
            className={`h-10 w-16 text-center tabular-nums ${field}`}
          />
          <button
            type="button"
            onClick={() => { setValue(String(clampValue(parseNumberInput(value, 2) + 1))); sfx.tap() }}
            aria-label="زد النقاط"
            className={stepper}
          >
            <Plus size={16} />
          </button>
          <button
            disabled={busy}
            className={`mr-auto flex h-10 items-center gap-1 rounded-xl px-4 text-xs font-semibold text-white disabled:opacity-50 ${kind === 'positive' ? 'bg-slate-900 dark:bg-slate-100 dark:text-slate-900' : 'bg-rose-500'}`}
          >
            <Plus size={14} /> إضافة
          </button>
        </div>
        <div className="relative space-y-1.5">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">حركتها عند المنح</p>
          <FxPicker value={newFx} onChange={setNewFx} />
          <button
            type="button"
            onClick={() => previewSkill(sign * addValue, name, newFx)}
            className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 active:scale-95 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            <Play size={11} /> معاينة
          </button>
        </div>
        <p className="relative text-[11px] text-slate-400">
          {kind === 'positive' ? 'ستُضاف كمهارة إيجابية بقيمة +' : 'ستُضاف كمهارة «يحتاج عمل» بقيمة −'}{addValue}.
        </p>
      </form>

      {/* The preview plays in the same full-screen layer the board uses. */}
      {preview && <AwardBurst burst={preview} />}
    </div>
  )
}

/** The animation choices: a colour dot, its name, and a tick when picked. */
function FxPicker({ value, onChange }: { value: FxId; onChange: (id: FxId) => void }) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {FX_ORDER.map((id) => {
        const fx = FX[id]
        const active = value === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => { onChange(id); sfx.tap() }}
            aria-pressed={active}
            aria-label={`حركة ${fx.label}`}
            className={`flex items-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] font-bold transition active:scale-95 ${
              active
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: fx.color, boxShadow: `0 0 8px ${tint(fx.color, 0.8)}` }}
            />
            <span className="truncate">{fx.label}</span>
            {active && <Check size={11} className="mr-auto shrink-0" />}
          </button>
        )
      })}
    </div>
  )
}
