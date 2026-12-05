import {
  addDoc, collection, deleteDoc, deleteField, doc, getDoc, getDocs, onSnapshot, orderBy, query,
  setDoc, updateDoc, where, writeBatch, type DocumentData, type WriteBatch,
} from 'firebase/firestore'
import { db } from '../firebase'
import { DEFAULT_NEEDS_WORK, DEFAULT_SKILLS, type AttendanceMark, type AttendanceRecord, type MonthlyArchive, type PointEvent, type ReportSend, type SabeelClass, type Skill, type Student, type Teacher } from '../types'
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

// --- Realtime ---
// Everything the teacher sees follows the database. A point awarded on the
// phone appears on the tablet, an approval from the admin panel unlocks the
// teacher's account, and nothing needs a manual reload.
function subscribeRows<T>(
  coll: string,
  teacherId: string,
  onRows: (rows: T[]) => void,
  onError: (e: unknown) => void,
  orderField = 'createdAt',
): () => void {
  try {
    const q = query(collection(mustDb(), coll), where('teacherId', '==', teacherId))
    return onSnapshot(q, (snap) => {
      const rows = snap.docs.map((d) => to<T>(d.id, d.data()))
      rows.sort((a, b) => {
        const av = (a as Record<string, unknown>)[orderField]
        const bv = (b as Record<string, unknown>)[orderField]
        if (typeof av === 'number' && typeof bv === 'number') return av - bv
        return String(av ?? '').localeCompare(String(bv ?? ''))
      })
      onRows(rows)
    }, onError)
  } catch (e) {
    onError(e)
    return () => { /* nothing was opened */ }
  }
}

export const subscribeClasses = (teacherId: string, onRows: (rows: SabeelClass[]) => void, onError: (e: unknown) => void) =>
  subscribeRows<SabeelClass>('classes', teacherId, onRows, onError)
export const subscribeStudents = (teacherId: string, onRows: (rows: Student[]) => void, onError: (e: unknown) => void) =>
  subscribeRows<Student>('sc_students', teacherId, onRows, onError)
export const subscribeSkills = (teacherId: string, onRows: (rows: Skill[]) => void, onError: (e: unknown) => void) =>
  subscribeRows<Skill>('skills', teacherId, onRows, onError)
export const subscribePointEvents = (teacherId: string, onRows: (rows: PointEvent[]) => void, onError: (e: unknown) => void) =>
  subscribeRows<PointEvent>('pointEvents', teacherId, onRows, onError)
export const subscribeReportSends = (teacherId: string, onRows: (rows: ReportSend[]) => void, onError: (e: unknown) => void) =>
  subscribeRows<ReportSend>('reportSends', teacherId, onRows, onError)

// Attendance is sorted by its date string, not by createdAt.
export const subscribeAttendance = (teacherId: string, onRows: (rows: AttendanceRecord[]) => void, onError: (e: unknown) => void) =>
  subscribeRows<AttendanceRecord>('attendance', teacherId, onRows, onError, 'date')

export function subscribeTeacher(uid: string, onRow: (t: Teacher | null) => void, onError: (e: unknown) => void): () => void {
  try {
    return onSnapshot(doc(mustDb(), 'teachers', uid), (snap) => {
      onRow(snap.exists() ? to<Teacher>(snap.id, snap.data()) : null)
    }, onError)
  } catch (e) {
    onError(e)
    return () => { /* nothing was opened */ }
  }
}

export function subscribeTeachers(onRows: (rows: Teacher[]) => void, onError: (e: unknown) => void): () => void {
  try {
    return onSnapshot(query(collection(mustDb(), 'teachers'), orderBy('createdAt', 'asc')), (snap) => {
      onRows(snap.docs.map((d) => to<Teacher>(d.id, d.data())))
    }, onError)
  } catch (e) {
    onError(e)
    return () => { /* nothing was opened */ }
  }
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
//
// The read below is by teacherId, never by studentId: the security rules only
// let a teacher read documents carrying their own teacherId, so a query
// filtered by studentId alone cannot be proven safe and Firestore refuses the
// whole read with permission-denied — which is exactly why deleting a student
// always answered "ليس لديك صلاحية". Filtering in the app needs no composite
// index and no rules change.
async function ownedEvents(db: ReturnType<typeof mustDb>, teacherId: string) {
  const snap = await getDocs(query(collection(db, 'pointEvents'), where('teacherId', '==', teacherId)))
  return snap.docs
}

export async function deleteStudent(id: string, teacherId: string) {
  const db = mustDb()
  const events = await ownedEvents(db, teacherId)
  const sheets = await getDocs(query(collection(db, 'attendance'), where('teacherId', '==', teacherId)))
  const actions: Array<(batch: WriteBatch) => void> = []
  for (const d of events) {
    if (d.data().studentId === id) actions.push((batch) => batch.delete(d.ref))
  }
  for (const d of sheets.docs) {
    const marks = (d.data().marks ?? {}) as Record<string, string>
    if (!(id in marks)) continue
    const next = { ...marks }
    delete next[id]
    if (Object.keys(next).length === 0) actions.push((batch) => batch.delete(d.ref))
    else actions.push((batch) => batch.update(d.ref, { marks: next }))
  }
  // Chunked, so a child with hundreds of points still deletes in one go, and
  // the student document goes last: a failed chunk leaves something to retry
  // instead of orphaned points.
  await commitChunks(actions)
  await deleteDoc(doc(db, 'sc_students', id))
}

// --- Recycle bin ---
// Deleting a student is never immediate: their document, every point they
// earned and their marks in every attendance sheet are copied to `trash`
// first, so a wrong tap is one click away from being undone.
export interface TrashItem {
  id: string
  teacherId: string
  kind: 'student'
  createdAt: number
  name: string
  student: Student
  events: PointEvent[]
  attendance: Array<{ classId: string; date: string; marks: Record<string, AttendanceMark> }>
}

export async function moveStudentToTrash(student: Student, teacherId: string): Promise<void> {
  const database = mustDb()
  const eventSnap = await ownedEvents(database, teacherId)
  const events = eventSnap
    .filter((d) => d.data().studentId === student.id)
    .map((d) => to<PointEvent>(d.id, d.data()))

  const sheetSnap = await getDocs(query(collection(database, 'attendance'), where('teacherId', '==', teacherId)))
  const attendance: TrashItem['attendance'] = []
  for (const d of sheetSnap.docs) {
    const marks = (d.data().marks ?? {}) as Record<string, AttendanceMark>
    if (!(student.id in marks)) continue
    attendance.push({ classId: String(d.data().classId ?? ''), date: String(d.data().date ?? ''), marks: { [student.id]: marks[student.id] } })
  }

  await addDoc(collection(database, 'trash'), {
    teacherId, kind: 'student', createdAt: Date.now(), name: student.name, student, events, attendance,
  })
  await deleteStudent(student.id, teacherId)
}

export async function listTrash(teacherId: string): Promise<TrashItem[]> {
  const snap = await getDocs(query(collection(mustDb(), 'trash'), where('teacherId', '==', teacherId)))
  return snap.docs
    .map((d) => to<TrashItem>(d.id, d.data()))
    .sort((a, b) => b.createdAt - a.createdAt)
}

async function commitChunks(actions: Array<(batch: WriteBatch) => void>) {
  if (actions.length === 0) return
  const database = mustDb()
  for (let i = 0; i < actions.length; i += 400) {
    const batch = writeBatch(database)
    for (const act of actions.slice(i, i + 400)) act(batch)
    await batch.commit()
  }
}

export async function restoreTrashItem(item: TrashItem, teacherId: string): Promise<void> {
  const actions: Array<(batch: WriteBatch) => void> = []
  const student: Student = { ...item.student, teacherId }
  actions.push((batch) => batch.set(doc(mustDb(), 'sc_students', student.id), student))
  for (const ev of item.events) {
    actions.push((batch) => batch.set(doc(mustDb(), 'pointEvents', ev.id), { ...ev, teacherId }))
  }
  for (const sheet of item.attendance) {
    const id = `${teacherId}_${sheet.classId}_${sheet.date}`
    actions.push((batch) => batch.set(doc(mustDb(), 'attendance', id), {
      teacherId, classId: sheet.classId, date: sheet.date, marks: sheet.marks, updatedAt: Date.now(),
    }, { merge: true }))
  }
  actions.push((batch) => batch.delete(doc(mustDb(), 'trash', item.id)))
  await commitChunks(actions)
}

export async function deleteTrashItem(id: string): Promise<void> {
  await deleteDoc(doc(mustDb(), 'trash', id))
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
export async function createSkill(teacherId: string, name: string, points: number, fx?: Skill['fx']) {
  const ref = await addDoc(collection(mustDb(), 'skills'), {
    teacherId, name: name.trim(), points, ...(fx ? { fx } : {}), createdAt: Date.now(),
  })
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
export async function updatePointEvent(id: string, patch: { points: number; note?: string }) {
  // An emptied note is removed entirely: Firestore rejects `undefined` and a
  // leftover empty string would show a stray dot in the history list.
  await updateDoc(doc(mustDb(), 'pointEvents', id), {
    points: patch.points,
    note: patch.note ? patch.note : deleteField(),
  })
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

// --- Full backup ---
// One JSON file with everything this teacher owns. It is the only copy that
// survives a lost account, a wrong bulk delete or a Firestore mishap, and it
// can be loaded back into any account.
export interface Backup {
  app: 'sabeel-class'
  version: 1
  exportedAt: number
  classes: SabeelClass[]
  students: Student[]
  skills: Skill[]
  pointEvents: PointEvent[]
  attendance: AttendanceRecord[]
  monthlyArchives: MonthlyArchive[]
  reportSends: ReportSend[]
}

export async function buildBackup(teacherId: string): Promise<Backup> {
  const [classes, students, skills, pointEvents, attendance, monthlyArchives, reportSends] = await Promise.all([
    listClasses(teacherId),
    listStudents(teacherId),
    listSkills(teacherId),
    listPointEvents(teacherId),
    listAttendance(teacherId),
    listArchives(teacherId),
    listReportSends(teacherId),
  ])
  return {
    app: 'sabeel-class', version: 1, exportedAt: Date.now(),
    classes, students, skills, pointEvents, attendance, monthlyArchives, reportSends,
  }
}

// Restores a backup into the signed-in teacher's account: documents keep the
// ids they had, and the owner is always rewritten to the current account so a
// file can be moved between teachers.
export async function applyBackup(teacherId: string, raw: unknown): Promise<number> {
  const data = raw as Partial<Backup> | null
  if (!data || !Array.isArray(data.students) || !Array.isArray(data.classes)) {
    throw Object.assign(new Error('bad-backup'), { code: 'bad-backup' })
  }
  const actions: Array<(batch: WriteBatch) => void> = []
  const put = (coll: string, rows: unknown[] | undefined) => {
    for (const row of rows ?? []) {
      const record = row as Record<string, unknown>
      const id = typeof record.id === 'string' ? record.id : ''
      if (!id) continue
      const next: Record<string, unknown> = { ...record, teacherId }
      delete next.id
      actions.push((batch) => batch.set(doc(mustDb(), coll, id), next))
    }
  }
  put('classes', data.classes)
  put('sc_students', data.students)
  put('skills', data.skills)
  put('pointEvents', data.pointEvents)
  put('attendance', data.attendance)
  put('monthlyArchives', data.monthlyArchives)
  put('reportSends', data.reportSends)
  await commitChunks(actions)
  return actions.length
}
