import { useState } from 'react'
import { Award, CalendarCheck, MessageCircle, Sparkles, Trophy, Wand2 } from 'lucide-react'
import type { Teacher } from '../types'

const STEPS = [
  {
    icon: Sparkles,
    title: 'أهلاً بك في Sabeel Class',
    text: 'نظام سبيل لإدارة الحلقات: نقاط تحفّز طلابك، وحضور، وتقارير لأولياء الأمور — كل حاجة في مكان واحد. خلّينا نشوف كل تبويب بيعمل إيه.',
  },
  {
    icon: Award,
    title: 'الطلاب والنقاط',
    text: 'أنشئ حلقة وأضف طلابها. اضغط على أي طالب لمنحه نقاطاً في الحفظ أو التجويد أو المراجعة أو الواجب أو المشاركة — واضغط على النقاط نفسها للتراجع عنها. من هنا كمان تعدّل بيانات الطالب أو تحذفه.',
  },
  {
    icon: CalendarCheck,
    title: 'الحضور',
    text: 'سجّل حضور كل يوم: حاضر، متأخر، أو غائب. والطالب اللي متعلّمش بيتسجّل غائب تلقائياً عند الحفظ. نسبة الحضور بتتحسب من «حاضر» فقط.',
  },
  {
    icon: Trophy,
    title: 'المتصدرون',
    text: 'ترتيب الشهر ومنصة التتويج لأوائل الطلاب. النقاط بتتصفّر أول كل شهر، وترتيب الشهر المنتهي بيتحفظ في الأرشيف وتقدر ترجع تشوفه في أي وقت.',
  },
  {
    icon: MessageCircle,
    title: 'تقرير ولي الأمر',
    text: 'اختار الطالب والشهر، هتشوف نقاطه وحضوره وآخر نشاطاته. انسخ التقرير أو ابعته واتساب لولي الأمر بضغطة واحدة.',
  },
  {
    icon: Wand2,
    title: 'المهارات وملفك',
    text: 'من تبويب المهارات عدّل قيمة النقاط لكل مهارة أو أضف مهارة جديدة. ومن ملفي الشخصي حدّث بياناتك، ولو احتجت الشرح ده تاني هتلاقيه هناك.',
  },
]

// First-run guided tour: one friendly card per feature, with dots and
// next/skip controls. Shown once per teacher (remembered on this device);
// it can be replayed any time from the profile tab.
export function Onboarding({ teacher, onDone }: { teacher: Teacher; onDone: () => void }) {
  const [step, setStep] = useState(0)
  const last = step === STEPS.length - 1
  const current = STEPS[step]
  const Icon = current.icon

  function finish() {
    try { localStorage.setItem(`sabeel-onboarded-${teacher.uid}`, '1') } catch { /* ignore */ }
    onDone()
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4" onClick={finish}>
      <div
        key={step}
        className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-2xl animate-fade-up text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-400">
          <Icon size={30} />
        </div>
        <h2 className="mt-5 text-xl font-bold text-slate-800 dark:text-slate-100">{current.title}</h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{current.text}</p>

        <div className="mt-6 flex items-center justify-center gap-1.5">
          {STEPS.map((_, i) => (
            <button
              key={i}
              onClick={() => setStep(i)}
              aria-label={`الخطوة ${i + 1}`}
              className={`h-2 rounded-full transition-all ${i === step ? 'w-6 bg-sky-500' : 'w-2 bg-slate-200 dark:bg-slate-700'}`}
            />
          ))}
        </div>

        <div className="mt-6 flex gap-2">
          <button
            onClick={() => (last ? finish() : setStep(step + 1))}
            className="flex-1 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-bold py-3 text-sm transition active:scale-[0.98]"
          >
            {last ? 'ابدأ الاستخدام' : 'التالي'}
          </button>
          {!last && (
            <button onClick={finish} className="rounded-2xl bg-slate-100 dark:bg-slate-800 font-semibold px-5 py-3 text-sm text-slate-500">
              تخطَّ
            </button>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-400">
          الخطوة {step + 1} من {STEPS.length}
        </p>
      </div>
    </div>
  )
}

export function isOnboarded(uid: string): boolean {
  try {
    return localStorage.getItem(`sabeel-onboarded-${uid}`) === '1'
  } catch {
    return false
  }
}
