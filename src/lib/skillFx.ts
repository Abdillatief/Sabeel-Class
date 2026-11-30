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
}

export const FX: Record<FxId, SkillFx> = {
  sharingan: { id: 'sharingan', color: '#ef4444' },
  rasengan: { id: 'rasengan', color: '#38bdf8' },
  chidori: { id: 'chidori', color: '#22d3ee' },
  hiraishin: { id: 'hiraishin', color: '#fbbf24' },
  clone: { id: 'clone', color: '#e2e8f0' },
  susanoo: { id: 'susanoo', color: '#a78bfa' },
  truth: { id: 'truth', color: '#93c5fd' },
  amaterasu: { id: 'amaterasu', color: '#b91c1c' },
  spark: { id: 'spark', color: '#f59e0b' },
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
