import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { doc, setDoc } from 'firebase/firestore'
import { Download, LogOut, Moon, Sun, Volume2, VolumeX } from 'lucide-react'
import { auth, db, isFirebaseConfigured } from './firebase'
import { ADMIN_EMAIL, type AttendanceRecord, type PointEvent, type ReportSend, type SabeelClass, type Skill, type Student, type Teacher } from './types'
import { Logo, LoadingScreen } from './components/Logo'
import { LoginScreen } from './components/LoginScreen'
import { WelcomeScreen } from './components/WelcomeScreen'
import { Notice } from './components/Notice'
import { Onboarding, isOnboarded } from './components/Onboarding'
import { DownloadTab } from './components/DownloadTab'
import { isRunningInApp } from './lib/isInApp'
import { checkForApkUpdate, type ApkUpdate } from './lib/appUpdate'
import { UpdateBanner } from './components/UpdateBanner'
import { notifyError, safe } from './lib/errors'
import { PointsBoard } from './components/PointsBoard'

// The board the teacher lands on ships with the app; every other section gets
// its own small chunk, downloaded the first time it is opened. That keeps the
// first load light on a phone without changing anything on screen.
const AttendanceTab = lazy(() => import('./components/AttendanceTab').then((m) => ({ default: m.AttendanceTab })))
const LeaderboardTab = lazy(() => import('./components/LeaderboardTab').then((m) => ({ default: m.LeaderboardTab })))
const ReportTab = lazy(() => import('./components/ReportTab').then((m) => ({ default: m.ReportTab })))
const SkillsTab = lazy(() => import('./components/SkillsTab').then((m) => ({ default: m.SkillsTab })))
const ProfileTab = lazy(() => import('./components/ProfileTab').then((m) => ({ default: m.ProfileTab })))
const AdminTab = lazy(() => import('./components/AdminTab').then((m) => ({ default: m.AdminTab })))
import { isMuted, setMuted, sfx } from './lib/sound'
import { monthKey } from './lib/utils'
import {
  archiveFinishedMonths, ensureDefaultSkills, getTeacher, subscribeAttendance, subscribeClasses,
  subscribePointEvents, subscribeReportSends, subscribeSkills, subscribeStudents, subscribeTeacher,
  subscribeTeachers,
} from './services/store'

type Tab = 'students' | 'attendance' | 'leaderboard' | 'report' | 'skills' | 'profile' | 'admin'

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'students', label: 'الحلقة' },
  { id: 'attendance', label: 'الحضور' },
  { id: 'leaderboard', label: 'المتصدرون' },
  { id: 'report', label: 'التقارير' },
  { id: 'skills', label: 'المهارات' },
  { id: 'profile', label: 'حسابي' },
]

function useTheme() {
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem('sabeel-theme')
      if (saved) return saved === 'dark'
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
    } catch {
      return false
    }
  })
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try { localStorage.setItem('sabeel-theme', dark ? 'dark' : 'light') } catch { /* ignore */ }
  }, [dark])
  return { dark, toggle: () => setDark((d) => !d) }
}

export default function App() {
  const { dark, toggle } = useTheme()
  const [muted, setMutedState] = useState(isMuted())
  const [user, setUser] = useState<User | null>(null)
  const [teacher, setTeacher] = useState<Teacher | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [dataLoading, setDataLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [welcome, setWelcome] = useState(false)
  const [showTour, setShowTour] = useState(false)
  const [showDownload, setShowDownload] = useState(false)
  const inApp = isRunningInApp()
  const [loggedOut, setLoggedOut] = useState(false)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [tab, setTab] = useState<Tab>('students')
  const [apkUpdate, setApkUpdate] = useState<ApkUpdate | null>(null)

  // A newer APK on the site: show a notice that takes the teacher straight to
  // the download. Dismissing it hides the notice for that version only.
  useEffect(() => {
    let alive = true
    const check = async () => {
      const next = await checkForApkUpdate()
      if (!alive || !next) return
      let dismissed = ''
      try { dismissed = localStorage.getItem('sabeel-apk-dismissed') || '' } catch { /* ignore */ }
      if (dismissed !== String(next.versionCode)) setApkUpdate(next)
    }
    void check()
    const onVisible = () => { if (document.visibilityState === 'visible') void check() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { alive = false; document.removeEventListener('visibilitychange', onVisible) }
  }, [])

  const [classes, setClasses] = useState<SabeelClass[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [skills, setSkills] = useState<Skill[]>([])
  const [events, setEvents] = useState<PointEvent[]>([])
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([])
  const [sends, setSends] = useState<ReportSend[]>([])
  const [allTeachers, setAllTeachers] = useState<Teacher[]>([])
  const liveStops = useRef<Array<() => void>>([])
  const archivedMonth = useRef('')

  const stopLive = useCallback(() => {
    for (const stop of liveStops.current) stop()
    liveStops.current = []
  }, [])

  // Everything the teacher sees follows the database instead of being fetched
  // once: a point given on the phone appears on the tablet, an approval opens
  // the account, and a profile edit updates the header — with no reload.
  const startLive = useCallback((t: Teacher) => {
    stopLive()
    setLoadError(false)
    if (t.status !== 'approved') {
      setDataLoading(false)
      if (t.role === 'admin') liveStops.current.push(subscribeTeachers(setAllTeachers, () => { /* optional */ }))
      return
    }
    setDataLoading(true)
    const pending = new Set(['teacher', 'classes', 'students', 'skills', 'events', 'attendance', 'sends'])
    const mark = (key: string) => {
      pending.delete(key)
      if (pending.size === 0) setDataLoading(false)
    }
    const fail = (e: unknown) => {
      setLoadError(true)
      setDataLoading(false)
      notifyError(e)
    }
    liveStops.current.push(
      subscribeTeacher(t.uid, (next) => { if (next) setTeacher(next); mark('teacher') }, fail),
      subscribeClasses(t.uid, (rows) => { setClasses(rows); mark('classes') }, fail),
      subscribeStudents(t.uid, (rows) => { setStudents(rows); mark('students') }, fail),
      subscribeSkills(t.uid, (rows) => { setSkills(rows); mark('skills') }, fail),
      subscribePointEvents(t.uid, (rows) => { setEvents(rows); mark('events') }, fail),
      subscribeAttendance(t.uid, (rows) => { setAttendance(rows); mark('attendance') }, fail),
      subscribeReportSends(t.uid, (rows) => { setSends(rows); mark('sends') }, fail),
    )
    if (t.role === 'admin') liveStops.current.push(subscribeTeachers(setAllTeachers, fail))
    // A brand-new teacher gets the default skills once; the live snapshot above
    // then shows them without another fetch.
    void ensureDefaultSkills(t.uid).catch((e) => console.error('Default skills', e))
  }, [stopLive])

  // Kept for the children's existing "after a write" callbacks: the writes are
  // already reflected live, so this must not fetch the collections a second time.
  const refresh = useCallback(() => { /* realtime */ }, [])

  // A finished month is archived when the app opens, not only when somebody
  // happens to visit the leaderboard that month.
  useEffect(() => {
    if (!teacher || teacher.status !== 'approved' || dataLoading || students.length === 0) return
    const key = `${teacher.uid}:${monthKey()}`
    if (archivedMonth.current === key) return
    archivedMonth.current = key
    void archiveFinishedMonths(teacher.uid, students, events).catch(() => { /* retried next open */ })
  }, [teacher, dataLoading, students, events])

  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down) }
  }, [])

  useEffect(() => {
    if (!auth) { setAuthLoading(false); return }
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u)
      if (!u) { stopLive(); setTeacher(null); setAuthLoading(false); return }
      try {
        const t = await getTeacher(u.uid)
        if (t) {
          setTeacher(t)
          startLive(t)
        } else {
          // Signed in with Google but no teacher doc yet (e.g. after a
          // re-install) — create it from the verified Google profile.
          const email = (u.email || '').toLowerCase()
          const isAdmin = email === ADMIN_EMAIL
          const fresh: Teacher = {
            id: u.uid, uid: u.uid, name: u.displayName || 'معلم سبيل', email,
            photoURL: u.photoURL, role: isAdmin ? 'admin' : 'teacher',
            status: isAdmin ? 'approved' : 'pending', createdAt: Date.now(),
          }
          if (db) await setDoc(doc(db, 'teachers', u.uid), fresh)
          setTeacher(fresh)
          startLive(fresh)
        }
      } catch (e) {
        console.error(e)
      } finally {
        setAuthLoading(false)
      }
    })
    return () => { unsub(); stopLive() }
  }, [startLive, stopLive])

  async function handleLogout() {
    stopLive()
    try { if (auth) await signOut(auth) } catch { /* ignore */ }
    setTeacher(null); setUser(null); setLoggedOut(true)
    setClasses([]); setStudents([]); setSkills([]); setEvents([]); setAttendance([]); setSends([])
    sfx.tap()
  }

  // The download page is browser-only: inside the app it never appears.
  if (showDownload && !inApp) return <DownloadTab onBack={() => setShowDownload(false)} />

  if (authLoading) return <LoadingScreen message="جارٍ التحقق من حسابك…" />
  // The app is not ready yet (no backend connection). Teachers only ever
  // see this calm, friendly screen — never technical details.
  if (!isFirebaseConfigured) {
    return (
      <div className="relative min-h-screen flex items-center justify-center p-6 bg-sky-50 dark:bg-slate-950 overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(186,230,253,0.8),transparent_70%)] dark:bg-[radial-gradient(circle,rgba(12,74,110,0.55),transparent_70%)]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(254,243,199,0.9),transparent_70%)] dark:bg-[radial-gradient(circle,rgba(120,53,15,0.4),transparent_70%)]" />
        <div className="relative max-w-md w-full rounded-3xl bg-white/90 dark:bg-slate-900/90 p-8 shadow-xl shadow-sky-900/5 ring-1 ring-sky-100 dark:ring-slate-800 text-center animate-fade-up">
          <div className="animate-soft-pulse rounded-full inline-flex">
            <Logo size={84} />
          </div>
          <h1 className="mt-5 text-2xl font-bold text-slate-800 dark:text-slate-100">Sabeel Class</h1>
          <p className="mt-1 text-sm font-semibold text-sky-600 dark:text-sky-400">التطبيق قيد التجهيز</p>
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            نعمل على تجهيز التطبيق لك — حاول مرة أخرى بعد قليل، ولو استمرت المشكلة تواصل مع إدارة الأكاديمية.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 w-full rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-bold py-3 transition-all duration-200 active:scale-[0.98] shadow-lg shadow-sky-500/25"
          >
            إعادة المحاولة
          </button>
        </div>
      </div>
    )
  }
  if (loggedOut && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-sky-50 dark:bg-slate-950">
        <div className="max-w-md w-full rounded-3xl bg-white dark:bg-slate-900 p-8 shadow-sm ring-1 ring-sky-100 dark:ring-slate-800 text-center animate-fade-up">
          <Logo size={72} />
          <h1 className="mt-4 text-xl font-bold">تم تسجيل الخروج</h1>
          <p className="mt-2 text-sm text-slate-500">بياناتك محفوظة في حسابك. لتبديل المعلم على هذا الجهاز، بدّل حساب جوجل المسجل في الجهاز أولاً.</p>
          <button onClick={() => { setLoggedOut(false); sfx.tap() }} className="mt-6 w-full rounded-2xl bg-sky-500 text-white font-bold py-3">تسجيل الدخول مرة أخرى</button>
        </div>
      </div>
    )
  }
  if (!user || !teacher) return <LoginScreen onShowDownload={() => setShowDownload(true)} onSignedIn={(t) => {
    setTeacher(t); setLoggedOut(false)
    if (t.status === 'approved') {
      startLive(t)
      setWelcome(true)
    }
  }} />

  // Pending / rejected states
  if (teacher.status === 'pending') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-sky-50 dark:bg-slate-950">
        <div className="max-w-md w-full rounded-3xl bg-white dark:bg-slate-900 p-8 text-center ring-1 ring-sky-100 dark:ring-slate-800">
          <Logo size={72} />
          <h1 className="mt-4 text-xl font-bold">طلبك بانتظار الموافقة</h1>
          <p className="mt-2 text-sm text-slate-500 leading-relaxed">أهلاً {teacher.name} — سجّلت بحساب {teacher.email}. أدمن الأكاديمية سيراجع طلبك قريباً، وستصلك الموافقة هنا بعد قبولك.</p>
          <button onClick={handleLogout} className="mt-6 w-full rounded-2xl bg-slate-100 dark:bg-slate-800 font-bold py-3 text-sm flex items-center justify-center gap-2"><LogOut size={16} /> تسجيل الخروج</button>
        </div>
      </div>
    )
  }
  if (teacher.status === 'rejected') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-sky-50 dark:bg-slate-950">
        <div className="max-w-md w-full rounded-3xl bg-white dark:bg-slate-900 p-8 text-center ring-1 ring-sky-100 dark:ring-slate-800">
          <Logo size={72} />
          <h1 className="mt-4 text-xl font-bold">تم رفض طلب التسجيل</h1>
          <p className="mt-2 text-sm text-slate-500">تواصل مع أدمن الأكاديمية، أو أعد إرسال الطلب.</p>
          <button
            onClick={async () => {
              const dbNow = db
              if (!dbNow) return
              await safe(async () => {
                await setDoc(doc(dbNow, 'teachers', teacher.uid), { ...teacher, status: 'pending' }, { merge: true })
                setTeacher({ ...teacher, status: 'pending' })
                sfx.save()
              })
            }}
            className="mt-6 w-full rounded-2xl bg-sky-500 text-white font-bold py-3"
          >
            إعادة إرسال الطلب
          </button>
          <button onClick={handleLogout} className="mt-3 w-full rounded-2xl bg-slate-100 dark:bg-slate-800 font-bold py-3 text-sm">تسجيل الخروج</button>
        </div>
      </div>
    )
  }

  // Right after a fresh sign-in: a short welcome, then the first-run tour.
  if (welcome) {
    return <WelcomeScreen name={teacher.name} onDone={() => {
      setWelcome(false)
      if (!isOnboarded(teacher.uid)) setShowTour(true)
    }} />
  }

  const tabs = teacher.role === 'admin' ? [...TABS, { id: 'admin' as Tab, label: 'الأكاديمية' }] : TABS
  const pendingCount = allTeachers.filter((x) => x.status === 'pending').length

  return (
    <div className="app-pattern min-h-screen text-slate-800 dark:text-slate-100">
      {showTour && <Onboarding teacher={teacher} onDone={() => setShowTour(false)} />}
      {/* No backdrop-filter here on purpose: a blur pinned to the top while the
          page scrolls behind it re-runs on every frame and is one of the
          heaviest things a phone can be asked to do. 95% white looks the same. */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-3 py-2.5 sm:px-4">
          <Logo size={38} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight">Sabeel Class</p>
            <p className="truncate text-[11px] text-slate-400">{teacher.name}</p>
          </div>
          <div className="mr-auto flex items-center gap-0.5">
            {!inApp && (
              <button
                onClick={() => { setShowDownload(true); sfx.tap() }}
                aria-label="تحميل التطبيق"
                title="تحميل التطبيق"
                className="p-2 rounded-full text-slate-500 transition duration-150 hover:bg-slate-100 active:scale-90 dark:hover:bg-slate-800"
              >
                <Download size={18} />
              </button>
            )}
            <button
              onClick={() => { const m = !muted; setMuted(m); setMutedState(m); if (!m) sfx.tap() }}
              className="p-2 rounded-full text-slate-500 transition duration-150 hover:bg-slate-100 active:scale-90 dark:hover:bg-slate-800"
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <button
              onClick={() => { toggle(); sfx.tap() }}
              className="p-2 rounded-full text-slate-500 transition duration-150 hover:bg-slate-100 active:scale-90 dark:hover:bg-slate-800"
              aria-label="تبديل الوضع الداكن والفاتح"
              title="دارك / لايت مود"
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 rounded-full p-2 text-xs font-semibold text-slate-500 transition duration-150 hover:bg-slate-100 active:scale-90 dark:hover:bg-slate-800"
              aria-label="تسجيل الخروج من حساب المعلم"
              title="تسجيل الخروج"
            >
              <LogOut size={18} />
              <span className="hidden sm:inline">خروج</span>
            </button>
            {teacher.photoURL && (
              <img
                src={teacher.photoURL}
                alt=""
                className="mr-1 h-8 w-8 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                referrerPolicy="no-referrer"
              />
            )}
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl items-end gap-0.5 overflow-x-auto px-2 sm:px-3" aria-label="أقسام التطبيق">
          {tabs.map((t) => {
            const active = tab === t.id
            return (
              <button
                key={t.id}
                onClick={(e) => {
                  // Bring the tapped tab fully into view: on a phone the last
                  // tabs sit past the edge of the scrollable row.
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
                  setTab(t.id)
                  sfx.tap()
                }}
                className={`relative shrink-0 whitespace-nowrap px-2 py-2.5 text-[12px] font-bold transition sm:px-3 sm:text-[13px] ${active ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}
              >
                {t.label}
                {t.id === 'admin' && pendingCount > 0 && (
                  <span className="mr-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] text-white">{pendingCount}</span>
                )}
                {active && <span className="animate-nav-underline absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-sky-500" />}
              </button>
            )
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-3 sm:px-4 py-4 sm:py-6">
        {!online && (
          <div className="mb-4 flex items-center gap-2 rounded-2xl bg-amber-50 p-3 text-xs font-semibold text-amber-700 ring-1 ring-amber-100 animate-fade-up dark:bg-amber-900/20 dark:text-amber-300 dark:ring-amber-900/40">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
            لا يوجد اتصال — كل ما تسجّله يُحفظ على الجهاز ويُرفع تلقائياً لما الشبكة ترجع.
          </div>
        )}
        {apkUpdate && (
          <div className="mb-4">
            <UpdateBanner
              update={apkUpdate}
              onDismiss={() => {
                try { localStorage.setItem('sabeel-apk-dismissed', String(apkUpdate.versionCode)) } catch { /* ignore */ }
                setApkUpdate(null)
              }}
            />
          </div>
        )}
        {loadError && !dataLoading && (
          <div className="mb-4 rounded-2xl bg-rose-50 dark:bg-rose-900/20 ring-1 ring-rose-100 dark:ring-rose-900/40 p-4 flex flex-wrap items-center gap-3 animate-fade-up">
            <p className="flex-1 text-sm font-semibold text-rose-600 dark:text-rose-300">تعذّر تحميل بياناتك، تحقق من الاتصال وحاول مرة أخرى.</p>
            <button onClick={() => startLive(teacher)} className="rounded-xl bg-rose-500 text-white px-4 py-2 text-sm font-bold">إعادة المحاولة</button>
          </div>
        )}
        {dataLoading ? (
          <LoadingScreen message="جارٍ تحميل فصولك وطلابك…" />
        ) : (
          // Keyed by tab: each section eases in when the teacher switches.
          <div key={tab} className="animate-rise">
            <Suspense fallback={<div className="min-h-[40vh]" />}>
              {tab === 'students' && <PointsBoard teacher={teacher} classes={classes} students={students} skills={skills} events={events} onReload={refresh} onEventsChange={setEvents} />}
              {tab === 'attendance' && <AttendanceTab teacher={teacher} classes={classes} students={students} onReload={refresh} />}
              {tab === 'leaderboard' && <LeaderboardTab teacher={teacher} students={students} events={events} onReload={refresh} />}
              {tab === 'report' && <ReportTab teacher={teacher} students={students} events={events} attendance={attendance} sends={sends} onReload={refresh} />}
              {tab === 'skills' && <SkillsTab teacher={teacher} skills={skills} onReload={refresh} />}
              {tab === 'profile' && <ProfileTab teacher={teacher} classes={classes} students={students} events={events} attendance={attendance} sends={sends} onReload={refresh} onLogout={handleLogout} onShowTour={() => setShowTour(true)} />}
              {tab === 'admin' && teacher.role === 'admin' && (
                <AdminTab teacherId={teacher.uid} teachers={allTeachers} onReload={refresh} archiveData={{ students, events }} />
              )}
            </Suspense>
          </div>
        )}
      </main>
      <Notice />
    </div>
  )
}
