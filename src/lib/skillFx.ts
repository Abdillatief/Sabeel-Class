// One signature effect per skill, in the spirit of famous anime moments:
// a spinning sharingan for memorising, a rasengan swirl for revision, chidori
// sparks for homework, a yellow flash for attendance, shadow clones for
// participation, a susanoo aura for tajweed, a light beam for prayer, and
// amaterasu's black flame for mistakes. Everything is CSS shapes + Web Audio,
// no copyrighted clips or images.

export type FxId =
  | 'sharingan'
  | 'rasengan'
  | 'chidori'
  | 'hiraishin'
  | 'clone'
  | 'susanoo'
  | 'truth'
  | 'amaterasu'
  | 'spark'

export interface SkillFx {
  id: FxId
  /** accent colour used by the overlay and the sound cue */
  color: string
  /** short Arabic name shown in the skill's animation picker */
  label: string
}

export const FX: Record<FxId, SkillFx> = {
  sharingan: { id: 'sharingan', color: '#ef4444', label: 'دوّامة' },
  rasengan: { id: 'rasengan', color: '#38bdf8', label: 'كرة' },
  chidori: { id: 'chidori', color: '#22d3ee', label: 'شرارة' },
  hiraishin: { id: 'hiraishin', color: '#fbbf24', label: 'وميض' },
  clone: { id: 'clone', color: '#cbd5e1', label: 'نسخ' },
  susanoo: { id: 'susanoo', color: '#a78bfa', label: 'هالة' },
  truth: { id: 'truth', color: '#93c5fd', label: 'نور' },
  amaterasu: { id: 'amaterasu', color: '#b91c1c', label: 'لهب' },
  spark: { id: 'spark', color: '#f59e0b', label: 'نجمة' },
}

/** The picker order: bright and friendly first, the deduction flame last. */
export const FX_ORDER: FxId[] = ['spark', 'sharingan', 'rasengan', 'chidori', 'hiraishin', 'clone', 'susanoo', 'truth', 'amaterasu']

/** The effect a skill plays: the teacher's own choice, else the name's default. */
export function fxOfSkill(skill: { name: string; points: number; fx?: FxId }): SkillFx {
  if (skill.fx) return FX[skill.fx]
  return skill.points < 0 ? FX.amaterasu : fxForSkill(skill.name, skill.points)
}

const RULES: Array<[RegExp, FxId]> = [
  [/غير متقن|خطأ|خطا|سلوك|عدم|نسيان|تأخر|تاخر/, 'amaterasu'],
  [/صليت|صلاة|صلوات|قيام|سنة/, 'truth'],
  [/حفظ|تسميع|قرآن|قرءان|سورة/, 'sharingan'],
  [/مراجعة|تدبر|تفسير|فهم/, 'rasengan'],
  [/حضور|حاضر|انتظام/, 'hiraishin'],
  [/واجب|كتابة|إملاء|خط/, 'chidori'],
  [/مشاركة|تعاون|تفاعل|نقاش/, 'clone'],
  [/تجويد|تلاوة|صوت|ترتيل|أداء/, 'susanoo'],
]

const FALLBACK: FxId[] = ['spark', 'rasengan', 'chidori', 'sharingan', 'susanoo', 'truth', 'hiraishin', 'clone']

function hash(text: string) {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0
  return Math.abs(h)
}

/** Deterministic: the same skill always gets the same effect. */
export function fxForSkill(name: string, points: number): SkillFx {
  if (points < 0) return FX.amaterasu
  for (const [test, id] of RULES) {
    if (test.test(name)) return FX[id]
  }
  return FX[FALLBACK[hash(name) % FALLBACK.length]]
}
