import type { FxId } from './lib/skillFx'

export type TeacherStatus = 'pending' | 'approved' | 'rejected'
export type TeacherRole = 'admin' | 'teacher'

export interface Teacher {
  id: string
  uid: string
  name: string
  email: string
  photoURL: string | null
  phone?: string
  role: TeacherRole
  status: TeacherStatus
  createdAt: number
  bio?: string
}

export interface SabeelClass {
  id: string
  teacherId: string
  name: string
  createdAt: number
}

export interface Student {
  id: string
  teacherId: string
  classId: string
  name: string
  avatar: number // 0-8 kid character, assigned randomly
  avatarColor: string // legacy accent colour (ring), kept for old records
  parentName?: string
  parentPhone?: string // international digits, no '+', e.g. 2010...
  countryCode?: string // e.g. '20'
  createdAt: number
}

export interface Skill {
  id: string
  teacherId: string
  name: string
  points: number // signed: 1..50 for a positive skill, -1..-50 for a "needs work" skill
  createdAt: number
  /** the animation this skill plays when awarded; unset = picked from its name */
  fx?: FxId
}

export interface PointEvent {
  id: string
  teacherId: string
  studentId: string
  classId: string
  skillId: string
  skillName: string
  points: number // positive = award, negative = deduction
  month: string // YYYY-MM
  createdAt: number
  date: string // YYYY-MM-DD
  note?: string // optional note the teacher attaches to a point
}

export type AttendanceMark = 'present' | 'late' | 'absent'

export interface AttendanceRecord {
  id: string // teacherId_classId_date
  teacherId: string
  classId: string
  date: string // YYYY-MM-DD
  marks: Record<string, AttendanceMark>
  updatedAt: number
}

export interface ArchiveEntry {
  studentId: string
  studentName: string
  avatar: number // 0-8 kid character
  avatarColor: string // legacy accent colour, kept for old records
  points: number
  rank: number
}

export interface MonthlyArchive {
  id: string // teacherId_YYYY-MM
  teacherId: string
  month: string // YYYY-MM
  entries: ArchiveEntry[]
  createdAt: number
}

export interface ReportSend {
  id: string
  teacherId: string
  studentId: string
  studentName: string
  month: string
  channel: 'whatsapp' | 'copy' | 'print'
  createdAt: number
}

export const DEFAULT_SKILLS: Array<{ name: string; points: number }> = [
  { name: 'الحفظ', points: 5 },
  { name: 'التجويد', points: 5 },
  { name: 'المراجعة', points: 3 },
  { name: 'الحضور', points: 2 },
  { name: 'الواجب', points: 3 },
  { name: 'المشاركة', points: 2 },
]

// Seeded only for a brand-new teacher, next to the positive skills above, so
// the board opens with both feedback tabs populated (like ClassDojo).
export const DEFAULT_NEEDS_WORK: Array<{ name: string; points: number }> = [
  { name: 'عدم الحفظ', points: -2 },
  { name: 'عدم الحضور', points: -2 },
  { name: 'إهمال الواجب', points: -2 },
  { name: 'عدم المشاركة', points: -1 },
]

export const AVATAR_COLORS = ['#7cc4e8', '#a5d8a7', '#ffd54f', '#f48fb1', '#b39ddb', '#ffab91', '#80cbc4', '#90caf9']

export const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL as string | undefined)?.trim().toLowerCase() || 'prnccrft@gmail.com'

// The app version lives in version.json — one source, synced into
// src/version.ts (and the manifest + Android build) on every build.
export { APP_VERSION, APP_VERSION_CODE } from './version'
