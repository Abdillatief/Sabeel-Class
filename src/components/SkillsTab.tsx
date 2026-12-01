import { useState } from 'react'
import { Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react'
import type { Skill, Teacher } from '../types'
import { skillStyle } from '../lib/skillStyles'
import { SkillArt } from './SkillArt'
import { signedPoints } from '../lib/points'
import { sfx } from '../lib/sound'
import { safe } from '../lib/errors'
import { createSkill, deleteSkill, updateSkill } from '../services/store'

// Positive skills raise a student's balance; "needs work" skills lower it.
// Both live in the same Firestore collection — the sign of `points` is what
// makes a skill negative, so nothing had to be migrated.
export function SkillsTab({ teacher, skills, onReload }: { teacher: Teacher; skills: Skill[]; onReload: () => void }) {
  const [kind, setKind] = useState<'positive' | 'negative'>('positive')
  const [name, setName] = useState('')
  const [value, setValue] = useState(2)
  const [busy, setBusy] = useState(false)

  const list = skills.filter((s) => (kind === 'positive' ? s.points > 0 : s.points < 0))
  const sign = kind === 'positive' ? 1 : -1

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 border-b border-slate-200 text-xs font-semibold dark:border-slate-800">
        <button
          onClick={() => { setKind('positive'); sfx.tap() }}
          className={`flex items-center gap-1 pb-2 ${kind === 'positive' ? 'border-b-2 border-emerald-500 text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}
        >
          <TrendingUp size={13} /> إيجابي
        </button>
        <button
          onClick={() => { setKind('negative'); sfx.tap() }}
          className={`flex items-center gap-1 pb-2 ${kind === 'negative' ? 'border-b-2 border-rose-500 text-rose-600 dark:text-rose-400' : 'text-slate-400'}`}
        >
          <TrendingDown size={13} /> يحتاج عمل
        </button>
        <span className="mr-auto pb-2 text-[11px] font-normal text-slate-400">{list.length}</span>
      </div>

      <div className="space-y-2">
        {list.map((sk, i) => {
          const style = skillStyle(sk.name, i)
          return (
            <div key={sk.id} className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${style.chip}`}>
                <SkillArt name={sk.name} points={sk.points} size={22} />
              </span>
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700 dark:text-slate-200">{sk.name}</span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${sk.points > 0 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-300'}`}>
                {signedPoints(sk.points)}
              </span>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
                القيمة
                <input
                  type="number" min={1} max={50}
                  value={Math.abs(sk.points)}
                  onChange={async (e) => {
                    const v = Math.max(1, Math.min(50, Number(e.target.value) || 1))
                    await safe(async () => { await updateSkill(sk.id, { points: sign * v }); onReload() })
                  }}
                  className="w-14 rounded-lg border border-slate-200 bg-transparent px-2 py-1 text-center text-xs text-slate-600 outline-none focus:border-sky-400 dark:border-slate-700 dark:text-slate-200"
                />
              </label>
              <button
                onClick={async () => {
                  if (!confirm(`حذف مهارة "${sk.name}"؟`)) return
                  await safe(async () => { await deleteSkill(sk.id); sfx.delete(); onReload() })
                }}
                aria-label={`حذف ${sk.name}`}
                className="rounded-xl bg-rose-50 p-2 text-rose-400 transition hover:text-rose-500 active:scale-95 dark:bg-rose-900/20"
              >
                <Trash2 size={15} />
              </button>
            </div>
          )
        })}
        {list.length === 0 && (
          <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400 dark:border-slate-700">
            {kind === 'positive' ? 'لا توجد مهارات' : 'لا توجد مهارات «يحتاج عمل»'}
          </p>
        )}
      </div>

      <form
        className="flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!name.trim()) return
          setBusy(true)
          await safe(async () => {
            await createSkill(teacher.uid, name, sign * Math.max(1, Math.min(50, value)))
            setName('')
            setValue(2)
            sfx.save()
            onReload()
          })
          setBusy(false)
        }}
      >
        <input
          value={name} onChange={(e) => setName(e.target.value)}
          placeholder={kind === 'positive' ? 'مهارة جديدة، مثال: الخط' : 'مثال: عدم التركيز'}
          className="min-w-40 flex-1 rounded-xl border border-slate-200 bg-transparent px-3 py-2 text-sm outline-none focus:border-sky-400 dark:border-slate-700"
        />
        <input
          type="number" min={1} max={50} value={value} onChange={(e) => setValue(Number(e.target.value))}
          aria-label="قيمة النقاط"
          className="w-20 rounded-xl border border-slate-200 bg-transparent px-3 py-2 text-center text-sm outline-none focus:border-sky-400 dark:border-slate-700"
        />
        <button disabled={busy} className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 ${kind === 'positive' ? 'bg-slate-900 dark:bg-slate-100 dark:text-slate-900' : 'bg-rose-500'}`}>
          <Plus size={14} /> إضافة
        </button>
        <p className="w-full text-[11px] text-slate-400">
          {kind === 'positive' ? 'ستُضاف كمهارة إيجابية بقيمة +' : 'ستُضاف كمهارة «يحتاج عمل» بقيمة −'}{Math.max(1, Math.min(50, value))}.
        </p>
      </form>
    </div>
  )
}
