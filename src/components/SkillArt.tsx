// A small drawing for every skill, so a teacher recognises it by picture
// before reading the name. Plain SVG shapes (no images, no fonts), sized by
// the caller; the paper/ink colours flip with the theme through CSS vars,
// while each skill keeps its own accent.

import type { ReactElement } from 'react'

type Props = { name: string; points?: number; size?: number }

const INK = 'var(--art-ink)'
const PAPER = 'var(--art-paper)'

const STAR = 'M24 14.5l2 4.9 5.2.4-4 3.4 1.3 5-4.5-2.8-4.5 2.8 1.3-5-4-3.4 5.2-.4z'

function Book() {
  return (
    <>
      <path
        d="M24 15.5c-3.4-2.3-7.6-3-11.5-2.7v20.4c3.9-.3 8.1.4 11.5 2.7 3.4-2.3 7.6-3 11.5-2.7V12.8c-3.9-.3-8.1.4-11.5 2.7z"
        fill={PAPER}
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M24 15.5v20.4" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <path d="M16.5 19.5c1.8.1 3.4.6 4.7 1.3M16.5 24.5c1.8.1 3.4.6 4.7 1.3" stroke="#38bdf8" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M31.5 20.8c-1.3-.7-2.9-1.2-4.7-1.3M31.5 25.8c-1.3-.7-2.9-1.2-4.7-1.3" stroke="#38bdf8" strokeWidth="1.7" strokeLinecap="round" />
    </>
  )
}

function Recite() {
  return (
    <>
      <path d="M12 38V23a12 12 0 0 1 24 0v15" fill={PAPER} stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M18.5 38V23.5a5.5 5.5 0 0 1 11 0V38" fill="none" stroke="#a78bfa" strokeWidth="2" strokeLinecap="round" />
      <path d="M24 27v11" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="24" cy="14" r="1.9" fill="#a78bfa" />
    </>
  )
}

function Review() {
  return (
    <>
      <path d="M12.5 24a11.5 11.5 0 1 0 3.4-8.2" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M15.5 9.5v6.8h6.8" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.5 24.5l3.2 3.2 6-6.4" fill="none" stroke="#10b981" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  )
}

function Calendar() {
  return (
    <>
      <rect x="9.5" y="13" width="29" height="26" rx="5" fill={PAPER} stroke={INK} strokeWidth="2" />
      <path d="M9.5 21h29" stroke={INK} strokeWidth="2" />
      <path d="M17 9.5v6M31 9.5v6" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M17.5 30l4 4 8-9" fill="none" stroke="#f59e0b" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </>
  )
}

function Homework() {
  return (
    <>
      <rect x="10.5" y="9.5" width="21" height="29" rx="4" fill={PAPER} stroke={INK} strokeWidth="2" />
      <path d="M16 18h11M16 24h11M16 30h6" stroke="#f43f5e" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M32.5 25.5l5.5 5.5-8.4 8.4-5.9 1.4 1.4-5.9z" fill="#fbbf24" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    </>
  )
}

function Participate() {
  return (
    <>
      <path
        d="M10 17a5 5 0 0 1 5-5h18a5 5 0 0 1 5 5v9a5 5 0 0 1-5 5H23l-8 6.5V31h-.5a5 5 0 0 1-5-5z"
        fill={PAPER}
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d={STAR} fill="#818cf8" transform="translate(0 1.5) scale(0.92) translate(2 2)" />
    </>
  )
}

function Prayer() {
  return (
    <>
      <path d="M24 9.5c4 3.1 6.2 6.1 6.2 9H17.8c0-2.9 2.2-5.9 6.2-9z" fill="#5eead4" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M13.5 19.5h21v18h-21z" fill={PAPER} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M22 37.5v-8a2 2 0 0 1 4 0v8" fill="none" stroke={INK} strokeWidth="2" />
      <path d="M13.5 25.5h21" stroke={INK} strokeWidth="1.6" />
      <circle cx="33" cy="12.5" r="1.6" fill="#fbbf24" />
    </>
  )
}

function NeedsWork() {
  return (
    <>
      <path
        d="M15 33a6.5 6.5 0 0 1-.6-13A8.5 8.5 0 0 1 31 19.6a5.7 5.7 0 0 1 1.6 11.4z"
        fill={PAPER}
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M24 17.5v9.5" stroke="#f43f5e" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="24" cy="31.5" r="1.6" fill="#f43f5e" />
    </>
  )
}

function Sparkle() {
  return (
    <>
      <path d={STAR} fill="#38bdf8" opacity="0.9" transform="translate(1 1)" />
      <path d="M36.5 12.5l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z" fill="#fbbf24" />
      <path d="M11.5 31.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="#f472b6" />
    </>
  )
}

const ARTS: Array<[RegExp, () => ReactElement]> = [
  [/صلاة|صلوات|صليت|قيام/, Prayer],
  [/غير متقن|عدم|إهمال|اهمال|نسيان|تأخر|تاخر|خطأ|خطا|سلوك/, NeedsWork],
  [/حفظ|تسميع|قرآن|قرءان|سورة/, Book],
  [/تجويد|تلاوة|ترتيل|صوت|أداء|اداء/, Recite],
  [/مراجعة|تدبر|تفسير|فهم/, Review],
  [/حضور|حاضر|انتظام/, Calendar],
  [/واجب|كتابة|إملاء|خط/, Homework],
  [/مشاركة|تعاون|تفاعل|نقاش/, Participate],
]

export function SkillArt({ name, points, size = 44 }: Props) {
  // A deduction always reads as a warning, whatever its name says.
  const Art = (points !== undefined && points < 0 ? NeedsWork : ARTS.find(([test]) => test.test(name))?.[1]) ?? Sparkle
  return (
    <svg className="skill-art" width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <Art />
    </svg>
  )
}

// The whole class, drawn as three students together. Uses currentColor so it
// sits correctly on the inverted class tile in both themes.
export function ClassArt({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <circle cx="15.5" cy="21" r="5" fill="currentColor" opacity="0.35" />
      <path d="M6.5 37c0-5 4-9 9-9s9 4 9 9" fill="currentColor" opacity="0.35" />
      <circle cx="32.5" cy="21" r="5" fill="currentColor" opacity="0.35" />
      <path d="M23.5 37c0-5 4-9 9-9s9 4 9 9" fill="currentColor" opacity="0.35" />
      <circle cx="24" cy="17" r="6" fill="currentColor" />
      <path d="M13.5 37.5c0-5.8 4.7-10.5 10.5-10.5s10.5 4.7 10.5 10.5" fill="currentColor" />
      <path d="M24 10.5v-3M36 13.5l2-2M12 13.5l-2-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
    </svg>
  )
}
