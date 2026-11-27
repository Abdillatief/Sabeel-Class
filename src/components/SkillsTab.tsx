import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Skill, Teacher } from '../types'
import { skillStyle } from '../lib/skillStyles'
import { sfx } from '../lib/sound'
import { safe } from '../lib/errors'
import { createSkill, deleteSkill, updateSkill } from '../services/store'

export function SkillsTab({ teacher, skills, onReload }: { teacher: Teacher; skills: Skill[]; onReload: () => void }) {
  const [name, setName] = useState('')
  const [points, setPoints] = useState(3)
  const [busy, setBusy] = useState(false)

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500 dark:text-slate-400">
        كل مهارة لها عدد نقاط ثابت — عندما تمنح نقطة، تُمنح بقيمة المهارة. عدّل القيمة (1–50) أو أضف مهارة جديدة أو احذف مهارة.
      </p>
      <div className="space-y-2">
        {skills.map((sk, i) => {
          const st = skillStyle(sk.name, i)
          const Icon = st.icon
          return (
            <div key={sk.id} className={`animate-fade-up stagger-${(i % 5) + 1} flex items-center gap-3 rounded-2xl bg-white dark:bg-slate-900 px-4 py-3 ring-2 ${st.ring} shadow-sm`}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${st.chip}`}><Icon size={19} /></span>
              <span className="flex-1 font-semibold text-sm">{sk.name}</span>
              <label className="text-xs text-slate-400 flex items-center gap-1.5">
                النقاط
                <input
                  type="number" min={1} max={50} value={sk.points}
                  onChange={async (e) => {
                    const v = Math.max(1, Math.min(50, Number(e.target.value) || 1))
                    await safe(async () => { await updateSkill(sk.id, { points: v }); onReload() })
                  }}
                  className="w-16 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1.5 text-sm text-center outline-none focus:border-sky-400"
                />
              </label>
              <button onClick={async () => { if (confirm(`حذف مهارة "${sk.name}"؟`)) { await safe(async () => { await deleteSkill(sk.id); sfx.delete(); onReload() }) } }} className="text-red-400 hover:text-red-500 p-2 rounded-xl bg-red-50 dark:bg-red-900/20 active:scale-95 transition" aria-label={`حذف ${sk.name}`}><Trash2 size={16} /></button>
            </div>
          )
        })}
        {skills.length === 0 && <p className="text-sm text-slate-400">لا توجد مهارات بعد.</p>}
      </div>
      <form
        className="rounded-2xl bg-white dark:bg-slate-900 p-4 ring-1 ring-slate-200 dark:ring-slate-800 flex flex-wrap gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!name.trim()) return
          setBusy(true)
          await safe(async () => {
            await createSkill(teacher.uid, name, Math.max(1, Math.min(50, points)))
            setName('')
            setPoints(3)
            sfx.save()
            onReload()
          })
          setBusy(false)
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم مهارة جديدة، مثال: الخط" className="flex-1 min-w-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-sky-400" />
        <input type="number" min={1} max={50} value={points} onChange={(e) => setPoints(Number(e.target.value))} className="w-20 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm text-center outline-none" aria-label="النقاط" />
        <button disabled={busy} className="rounded-xl bg-sky-500 text-white px-4 py-2 text-sm font-bold flex items-center gap-1"><Plus size={16} /> إضافة مهارة</button>
      </form>
    </div>
  )
}
