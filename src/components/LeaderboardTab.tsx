import { useEffect, useState } from 'react'
import { Crown, Medal, Star } from 'lucide-react'
import type { MonthlyArchive, PointEvent, Student, Teacher } from '../types'
import { Avatar } from './Avatar'
import { monthKey, monthLabel, rankRows } from '../lib/utils'
import { sfx } from '../lib/sound'
import { safe } from '../lib/errors'
import { archiveFinishedMonths, listArchives } from '../services/store'

export function LeaderboardTab({ teacher, students, events, onReload }: { teacher: Teacher; students: Student[]; events: PointEvent[]; onReload: () => void }) {
  const [archives, setArchives] = useState<MonthlyArchive[]>([])
  const [viewMonth, setViewMonth] = useState<string>(monthKey())
  const [archiving, setArchiving] = useState(false)

  useEffect(() => {
    void safe(async () => {
      await archiveFinishedMonths(teacher.uid, students, events)
      setArchives(await listArchives(teacher.uid))
    })
  }, [teacher.uid, students, events])

  const current = monthKey()
  const isCurrent = viewMonth === current
  const monthEvents = events.filter((e) => e.month === viewMonth)
  const totals = new Map<string, number>()
  for (const e of monthEvents) totals.set(e.studentId, (totals.get(e.studentId) ?? 0) + e.points)

  const liveRows = rankRows(
    students.map((s) => ({ student: s, points: totals.get(s.id) ?? 0 })),
  )
  const archived = archives.find((a) => a.month === viewMonth)
  const rows = isCurrent
    ? liveRows.map((r) => ({ id: r.student.id, name: r.student.name, avatar: r.student.avatar, color: r.student.avatarColor, points: r.points, rank: r.rank }))
    : (archived?.entries.map((e) => ({ id: e.studentId, name: e.studentName, avatar: e.avatar, color: e.avatarColor, points: e.points, rank: e.rank })) ?? [])

  const top3 = rows.slice(0, 3)
  const rest = rows.slice(3)
  const months = [current, ...archives.map((a) => a.month)].filter((v, i, a) => a.indexOf(v) === i).sort().reverse()

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm font-semibold">الشهر:</label>
        <select value={viewMonth} onChange={(e) => setViewMonth(e.target.value)} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm outline-none">
          {months.map((m) => (
            <option key={m} value={m}>{monthLabel(m)}{m === current ? ' — الحالي' : ' — مؤرشف'}</option>
          ))}
        </select>
        <button
          disabled={archiving}
          onClick={async () => { setArchiving(true); await archiveFinishedMonths(teacher.uid, students, events); setArchives(await listArchives(teacher.uid)); onReload(); setArchiving(false) }}
          className="w-full text-xs text-sky-600 underline underline-offset-2 sm:w-auto"
        >
          {archiving ? 'جارٍ الأرشفة…' : 'أرشفة الشهور المنتهية الآن'}
        </button>
      </div>

      {rows.length === 0 || rows.every((r) => r.points === 0) ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 p-8 text-center text-slate-500 dark:text-slate-400 ring-1 ring-slate-200 dark:ring-slate-800">
          لا توجد نقاط بعد في {monthLabel(viewMonth)}. امنح نقاطاً للطلاب وستظهر هنا.
        </div>
      ) : (
        <>
          {/* Podium */}
          <div className="grid grid-cols-3 gap-2 items-end">
            {[
              { row: top3[1], place: 2, h: 'h-20', icon: <Medal className="text-slate-400" size={20} /> },
              { row: top3[0], place: 1, h: 'h-32', icon: <Crown className="animate-crown text-amber-50" size={26} /> },
              { row: top3[2], place: 3, h: 'h-16', icon: <Medal className="text-amber-700" size={20} /> },
            ].map(({ row, place, h, icon }) => {
              // The winner is a category of their own: gold ring, bigger figure,
              // a glow behind them and a lit podium the other two never get.
              const champion = place === 1
              return (
                <div key={place} className="flex flex-col items-center animate-fade-up">
                  {row ? (
                    <>
                      <span className={champion ? 'relative rounded-full bg-gradient-to-b from-amber-200 via-amber-300 to-amber-500 p-1 shadow-[0_0_0_3px_rgba(251,191,36,0.35),0_12px_28px_-10px_rgba(217,119,6,0.9)]' : ''}>
                        {champion && <span aria-hidden className="absolute -inset-2 rounded-full bg-amber-300/30 blur-md" />}
                        <Avatar variant={row.avatar} color={row.color} size={champion ? 76 : 52} />
                      </span>
                      <p className={`mt-1 max-w-full truncate text-center font-bold ${champion ? 'text-base text-amber-600 dark:text-amber-300' : 'text-sm'}`}>{row.name}</p>
                      <p className={`font-bold ${champion ? 'text-sm text-amber-700 dark:text-amber-300' : 'text-xs text-sky-600'}`}>{row.points} نقطة</p>
                      {champion && <span className="mt-1 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">🏆 بطل الشهر</span>}
                    </>
                  ) : (
                    <p className="text-xs text-slate-400">—</p>
                  )}
                  <div
                    style={{ animationDelay: `${(3 - place) * 70}ms` }}
                    className={`animate-podium relative mt-2 w-full ${h} rounded-t-2xl flex flex-col items-center justify-start pt-2 ${champion
                      ? 'gloss-chip bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 text-white shadow-[0_-6px_24px_-8px_rgba(245,158,11,0.8)]'
                      : 'bg-sky-100 dark:bg-sky-900/40 text-slate-600 dark:text-slate-300'}`}
                  >
                    {icon}
                    {/* The real rank, so a shared second place shows 2 on both pedestals. */}
                    <span className={`font-bold ${champion ? 'text-xl' : 'text-lg'}`}>{row?.rank ?? place}</span>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Rest of ranking */}
          <div className="space-y-2">
            {rest.map((r, i) => (
              <div key={r.id} className={`animate-fade-up stagger-${(i % 5) + 1} flex items-center gap-3 rounded-2xl bg-white dark:bg-slate-900 px-4 py-3 ring-1 ring-slate-200 dark:ring-slate-800`}>
                <span className="w-7 text-center font-bold text-slate-400">{r.rank}</span>
                <Avatar variant={r.avatar} color={r.color} size={40} />
                <span className="flex-1 font-semibold text-sm">{r.name}</span>
                <span className="text-sm font-bold text-sky-600">{r.points} نقطة</span>
              </div>
            ))}
          </div>
        </>
      )}

      <button
        onClick={() => sfx.fanfare()}
        className="w-full rounded-2xl bg-white dark:bg-slate-900 py-2.5 text-sm font-semibold ring-1 ring-slate-200 dark:ring-slate-700 flex items-center justify-center gap-2"
      >
        <Star size={16} className="text-amber-500" /> تشغيل فانفار المتصدرين
      </button>
      <p className="text-xs text-slate-400">النقاط شهرية: تتصفّر تلقائياً مع أول كل شهر، وترتيب كل شهر منتهٍ يُحفظ في الأرشيف — كل الطلاب، وبترتيب مشترك عند التعادل.</p>
    </div>
  )
}
