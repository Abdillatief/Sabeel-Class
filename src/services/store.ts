import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, orderBy, query,
  setDoc, updateDoc, where, writeBatch, type DocumentData,
} from 'firebase/firestore'
import { db } from '../firebase'
import { DEFAULT_NEEDS_WORK, DEFAULT_SKILLS, type AttendanceRecord, type MonthlyArchive, type PointEvent, type ReportSend, type SabeelClass, type Skill, type Student, type Teacher } from '../types'
import { monthKey, rankRows } from '../lib/utils'

function mustDb() {
  if (!db) throw new Error('Firebase is not configured.')
  return db
}

function to<T>(id: string, data: DocumentData): T {
  return { id, ...(data as object) } as T
}

async function list<T>(coll: string, teacherId: string, orderField = 'createdAt'): Promise<T[]> {
  // No orderBy() in the query: a where() on one field plus orderBy() on a
  // different field needs a composite Firestore index, which a fresh
  // project does not have — every such query fails outright. Teacher
  // collections are small, so we sort in the app instead.
  const q = query(collection(mustDb(), coll), where('teacherId', '==', teacherId))
  const snap = await getDocs(q)
  const rows = snap.docs.map((d) => to<T>(d.id, d.data()))
  return rows.sort((a, b) => {
    const av = (a as Record<string, unknown>)[orderField]
    const bv = (b as Record<string, unknown>)[orderField]
    if (typeof av === 'number' && typeof bv === 'number') return av - bv
    return String(av ?? '').localeCompare(String(bv ?? ''))
  })
}

// --- Teachers ---
export async function getTeacher(uid: string): Promise<Teacher | null> {
  const snap = await getDoc(doc(mustDb(), 'teachers', uid))
  return snap.exists() ? to<Teacher>(snap.id, snap.data()) : null
}

export async function listTeachers(): Promise<Teacher[]> {
  const snap = await getDocs(query(collection(mustDb(), 'teachers'), orderBy('createdAt', 'asc')))
  return snap.docs.map((d) => to<Teacher>(d.id, d.data()))
}

export async function setTeacherStatus(uid: string, status: Teacher['status']) {
  await updateDoc(doc(mustDb(), 'teachers', uid), { status })
}

export async function updateTeacherProfile(uid: string, patch: Partial<Teacher>) {
  await updateDoc(doc(mustDb(), 'teachers', uid), patch)
}

// --- Classes ---
export const listClasses = (teacherId: string) => list<SabeelClass>('classes', teacherId)
export async function createClass(teacherId: string, name: string) {
  const ref = await addDoc(collection(mustDb(), 'classes'), { teacherId, name: name.trim(), createdAt: Date.now() })
  return ref.id
}
export async function renameClass(id: string, name: string) {
  await updateDoc(doc(mustDb(), 'classes', id), { name: name.trim() })
}
export async function deleteClass(id: string) {
  await deleteDoc(doc(mustDb(), 'classes', id))
}

// --- Students ---
export const listStudents = (teacherId: string) => list<Student>('sc_students', teacherId)
export async function createStudent(teacherId: string, data: Omit<Student, 'id' | 'teacherId' | 'createdAt'>) {
  const ref = await addDoc(collection(mustDb(), 'sc_students'), { ...data, teacherId, createdAt: Date.now() })
  return ref.id
}
export async function updateStudent(id: string, patch: Partial<Student>) {
  await updateDoc(doc(mustDb(), 'sc_students', id), patch)
}

// Delete a student AND everything tied to them: their point events and
// their marks in every attendance sheet. Finished-month archives are
// historical snapshots, so they are left untouched.
export async function deleteStudent(id: string, teacherId: string) {
  const db = mustDb()
  const batch = writeBatch(db)
  const events = await getDocs(query(collection(db, 'pointEvents'), where('studentId', '==', id)))
  for (const d of events.docs) {
    if (d.data().teacherId === teacherId) batch.delete(d.ref)
  }
  const sheets = await getDocs(query(collection(db, 'attendance'), where('teacherId', '==', teacherId)))
  for (const d of sheets.docs) {
    const marks = (d.data().marks ?? {}) as Record<string, string>
    if (!(id in marks)) continue
    const next = { ...marks }
    delete next[id]
    if (Object.keys(next).length === 0) batch.delete(d.ref)
    else batch.update(d.ref, { marks: next })
  }
  batch.delete(doc(db, 'sc_students', id))
  await batch.commit()
}

// --- Skills ---
export const listSkills = (teacherId: string) => list<Skill>('skills', teacherId)
export async function ensureDefaultSkills(teacherId: string) {
  const existing = await listSkills(teacherId)
  if (existing.length > 0) return existing
  for (const s of [...DEFAULT_SKILLS, ...DEFAULT_NEEDS_WORK]) {
    await addDoc(collection(mustDb(), 'skills'), { teacherId, name: s.name, points: s.points, createdAt: Date.now() })
  }
  return listSkills(teacherId)
}
export async function createSkill(teacherId: string, name: string, points: number) {
  const ref = await addDoc(collection(mustDb(), 'skills'), { teacherId, name: name.trim(), points, createdAt: Date.now() })
  return ref.id
}
export async function updateSkill(id: string, patch: Partial<Skill>) {
  await updateDoc(doc(mustDb(), 'skills', id), patch)
}
export async function deleteSkill(id: string) {
  await deleteDoc(doc(mustDb(), 'skills', id))
}

// --- Point events ---
export const listPointEvents = (teacherId: string) => list<PointEvent>('pointEvents', teacherId)
export async function awardPoints(teacherId: string, ev: Omit<PointEvent, 'id' | 'teacherId' | 'createdAt'>) {
  const ref = await addDoc(collection(mustDb(), 'pointEvents'), { ...ev, teacherId, createdAt: Date.now() })
  return ref.id
}
export async function deletePointEvent(id: string) {
  await deleteDoc(doc(mustDb(), 'pointEvents', id))
}

// Whole-class / multi-student awarding writes every point in ONE batch, so a
// class of 40 costs a single round trip instead of 40 sequential ones.
export async function awardPointsBatch(teacherId: string, rows: Array<Omit<PointEvent, 'id' | 'teacherId' | 'createdAt'>>) {
  const database = mustDb()
  const batch = writeBatch(database)
  const ids: string[] = []
  const createdAt = Date.now()
  for (const row of rows) {
    const ref = doc(collection(database, 'pointEvents'))
    // Firestore rejects `undefined` field values, so an empty note must be
    // omitted rather than written as undefined.
    const { note, ...rest } = row
    batch.set(ref, { ...rest, ...(note ? { note } : {}), teacherId, createdAt })
    ids.push(ref.id)
  }
  await batch.commit()
  return ids
}

export async function deletePointEvents(ids: string[]) {
  if (ids.length === 0) return
  const database = mustDb()
  const batch = writeBatch(database)
  for (const id of ids) batch.delete(doc(database, 'pointEvents', id))
  await batch.commit()
}

// --- Attendance ---
export async function getAttendance(teacherId: string, classId: string, date: string): Promise<AttendanceRecord | null> {
  const snap = await getDoc(doc(mustDb(), 'attendance', `${teacherId}_${classId}_${date}`))
  return snap.exists() ? to<AttendanceRecord>(snap.id, snap.data()) : null
}
export async function saveAttendance(teacherId: string, classId: string, date: string, marks: Record<string, string>) {
  await setDoc(doc(mustDb(), 'attendance', `${teacherId}_${classId}_${date}`), {
    teacherId, classId, date, marks, updatedAt: Date.now(),
  })
}
export async function listAttendance(teacherId: string): Promise<AttendanceRecord[]> {
  const q = query(collection(mustDb(), 'attendance'), where('teacherId', '==', teacherId))
  const snap = await getDocs(q)
  return snap.docs.map((d) => to<AttendanceRecord>(d.id, d.data())).sort((a, b) => a.date.localeCompare(b.date))
}

// --- Monthly archive ---
// Points reset every month because the leaderboard only counts the current
// month's events. The archive is a snapshot of each finished month so the
// ranking is never lost. It is written lazily when the leaderboard is opened
// (and by the manual "archive now" button in Academy Management).
export async function archiveFinishedMonths(teacherId: string, students: Student[], events: PointEvent[]): Promise<MonthlyArchive[]> {
  const current = monthKey()
  const months = [...new Set(events.map((e) => e.month))].filter((m) => m < current).sort()
  const out: MonthlyArchive[] = []
  for (const month of months) {
    const id = `${teacherId}_${month}`
    const existing = await getDoc(doc(mustDb(), 'monthlyArchives', id))
    if (existing.exists()) {
      out.push(to<MonthlyArchive>(existing.id, existing.data()))
      continue
    }
    const monthEvents = events.filter((e) => e.month === month)
    const totals = new Map<string, number>()
    for (const e of monthEvents) totals.set(e.studentId, (totals.get(e.studentId) ?? 0) + e.points)
    const rows = rankRows(
      students.map((s) => ({
        studentId: s.id, studentName: s.name, avatar: s.avatar, avatarColor: s.avatarColor,
        points: totals.get(s.id) ?? 0,
      })),
    ).map((r) => ({ studentId: r.studentId, studentName: r.studentName, avatar: r.avatar, avatarColor: r.avatarColor, points: r.points, rank: r.rank }))
    const archive: Omit<MonthlyArchive, 'id'> = { teacherId, month, entries: rows, createdAt: Date.now() }
    await setDoc(doc(mustDb(), 'monthlyArchives', id), archive)
    out.push({ id, ...archive })
  }
  return out.sort((a, b) => b.month.localeCompare(a.month))
}

export async function listArchives(teacherId: string): Promise<MonthlyArchive[]> {
  const q = query(collection(mustDb(), 'monthlyArchives'), where('teacherId', '==', teacherId))
  const snap = await getDocs(q)
  return snap.docs.map((d) => to<MonthlyArchive>(d.id, d.data())).sort((a, b) => b.month.localeCompare(a.month))
}

// --- Report sends log ---
export async function logReportSend(teacherId: string, data: Omit<ReportSend, 'id' | 'teacherId' | 'createdAt'>) {
  await addDoc(collection(mustDb(), 'reportSends'), { ...data, teacherId, createdAt: Date.now() })
}
export async function listReportSends(teacherId: string): Promise<ReportSend[]> {
  return list<ReportSend>('reportSends', teacherId)
}
