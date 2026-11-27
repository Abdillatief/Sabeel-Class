import { BookOpen, CalendarCheck, Mic, PenLine, RefreshCw, Star, Wand2, type LucideIcon } from 'lucide-react'

export interface SkillStyle {
  icon: LucideIcon
  /** classes for the icon chip */
  chip: string
  /** ring classes for the skill tile */
  ring: string
}

// Each skill has its own look: a colour and an icon, so a skill is
// recognisable at a glance. Matched by name for the built-in skills,
// otherwise by position.
const BY_NAME: Record<string, SkillStyle> = {
  'الحفظ': { icon: BookOpen, chip: 'bg-sky-100 text-sky-600 dark:bg-sky-900/50 dark:text-sky-300', ring: 'ring-sky-200 dark:ring-sky-800' },
  'التجويد': { icon: Mic, chip: 'bg-violet-100 text-violet-600 dark:bg-violet-900/50 dark:text-violet-300', ring: 'ring-violet-200 dark:ring-violet-800' },
  'المراجعة': { icon: RefreshCw, chip: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-300', ring: 'ring-emerald-200 dark:ring-emerald-800' },
  'الحضور': { icon: CalendarCheck, chip: 'bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-300', ring: 'ring-amber-200 dark:ring-amber-800' },
  'الواجب': { icon: PenLine, chip: 'bg-rose-100 text-rose-600 dark:bg-rose-900/50 dark:text-rose-300', ring: 'ring-rose-200 dark:ring-rose-800' },
  'المشاركة': { icon: Star, chip: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50 dark:text-indigo-300', ring: 'ring-indigo-200 dark:ring-indigo-800' },
}

const FALLBACK: SkillStyle[] = [
  ...Object.values(BY_NAME),
  { icon: Wand2, chip: 'bg-teal-100 text-teal-600 dark:bg-teal-900/50 dark:text-teal-300', ring: 'ring-teal-200 dark:ring-teal-800' },
]

export function skillStyle(name: string, index: number): SkillStyle {
  return BY_NAME[name] ?? FALLBACK[index % FALLBACK.length]
}
