import { AVATAR_COLORS } from '../types'

// 8 friendly monster avatars, drawn as simple SVG — the same idea as
// ClassDojo's monsters, but original shapes in the Sabeel palette.
export function Avatar({ variant = 0, color = AVATAR_COLORS[0], size = 56, className = '' }: { variant?: number; color?: string; size?: number; className?: string }) {
  const v = ((variant % 8) + 8) % 8
  const eye = '#1f2937'
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} role="img" aria-label={`avatar ${v + 1}`}>
      {v === 0 && (<><circle cx="50" cy="52" r="34" fill={color} /><circle cx="38" cy="48" r="6" fill="#fff" /><circle cx="62" cy="48" r="6" fill="#fff" /><circle cx="38" cy="48" r="3" fill={eye} /><circle cx="62" cy="48" r="3" fill={eye} /><path d="M38 66 Q50 74 62 66" stroke={eye} strokeWidth="3" fill="none" strokeLinecap="round" /></>)}
      {v === 1 && (<><path d="M30 30 L38 14 L46 30 Z" fill={color} /><path d="M54 30 L62 14 L70 30 Z" fill={color} /><circle cx="50" cy="55" r="34" fill={color} /><circle cx="38" cy="52" r="6" fill="#fff" /><circle cx="62" cy="52" r="6" fill="#fff" /><circle cx="38" cy="52" r="3" fill={eye} /><circle cx="62" cy="52" r="3" fill={eye} /><path d="M40 68 Q50 76 60 68" stroke={eye} strokeWidth="3" fill="none" strokeLinecap="round" /></>)}
      {v === 2 && (<><circle cx="50" cy="55" r="34" fill={color} /><circle cx="50" cy="50" r="11" fill="#fff" /><circle cx="50" cy="50" r="5" fill={eye} /><path d="M38 70 Q50 78 62 70" stroke={eye} strokeWidth="3" fill="none" strokeLinecap="round" /></>)}
      {v === 3 && (<><circle cx="22" cy="40" r="10" fill={color} /><circle cx="78" cy="40" r="10" fill={color} /><circle cx="50" cy="55" r="34" fill={color} /><circle cx="38" cy="52" r="6" fill="#fff" /><circle cx="62" cy="52" r="6" fill="#fff" /><circle cx="38" cy="52" r="3" fill={eye} /><circle cx="62" cy="52" r="3" fill={eye} /><circle cx="50" cy="66" r="4" fill={eye} /></>)}
      {v === 4 && (<><path d="M28 34 L20 14 L36 24 Z" fill={color} /><path d="M72 34 L80 14 L64 24 Z" fill={color} /><path d="M50 26 L54 10 L58 26 Z" fill={color} /><circle cx="50" cy="56" r="33" fill={color} /><circle cx="38" cy="52" r="6" fill="#fff" /><circle cx="62" cy="52" r="6" fill="#fff" /><circle cx="38" cy="52" r="3" fill={eye} /><circle cx="62" cy="52" r="3" fill={eye} /><path d="M40 68 Q50 74 60 68" stroke={eye} strokeWidth="3" fill="none" strokeLinecap="round" /></>)}
      {v === 5 && (<><circle cx="50" cy="55" r="34" fill={color} /><path d="M34 44 Q38 40 42 44" stroke={eye} strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M58 44 Q62 40 66 44" stroke={eye} strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M38 66 Q50 74 62 66" stroke={eye} strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M50 22 L50 12" stroke={eye} strokeWidth="3" strokeLinecap="round" /><circle cx="50" cy="10" r="4" fill="#ffd54f" /></>)}
      {v === 6 && (<><path d="M22 44 L34 40 L32 58 Z" fill={color} /><path d="M78 44 L66 40 L68 58 Z" fill={color} /><circle cx="50" cy="55" r="33" fill={color} /><circle cx="38" cy="52" r="6" fill="#fff" /><circle cx="62" cy="52" r="6" fill="#fff" /><circle cx="38" cy="52" r="3" fill={eye} /><circle cx="62" cy="52" r="3" fill={eye} /><path d="M42 68 h16" stroke={eye} strokeWidth="3" strokeLinecap="round" /></>)}
      {v === 7 && (<><path d="M50 18 Q56 8 66 10" stroke={eye} strokeWidth="3" fill="none" strokeLinecap="round" /><circle cx="68" cy="10" r="5" fill="#ffd54f" /><circle cx="50" cy="55" r="34" fill={color} /><circle cx="38" cy="52" r="6" fill="#fff" /><circle cx="62" cy="52" r="6" fill="#fff" /><circle cx="38" cy="52" r="3" fill={eye} /><circle cx="62" cy="52" r="3" fill={eye} /><path d="M38 66 Q50 76 62 66" stroke={eye} strokeWidth="3" fill="none" strokeLinecap="round" /></>)}
    </svg>
  )
}

export function AvatarPicker({ value, color, onChange, onColorChange }: { value: number; color: string; onChange: (v: number) => void; onColorChange: (c: string) => void }) {
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <button key={i} type="button" onClick={() => onChange(i)} aria-label={`avatar ${i + 1}`}
            className={`rounded-2xl border-2 p-1 transition ${value === i ? 'border-sky-500 bg-sky-50 dark:bg-sky-900/30 scale-105' : 'border-slate-200 dark:border-slate-700 hover:border-sky-300'}`}>
            <Avatar variant={i} color={color} size={44} />
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {AVATAR_COLORS.map((c) => (
          <button key={c} type="button" onClick={() => onColorChange(c)} aria-label={`colour ${c}`}
            className={`h-7 w-7 rounded-full border-2 ${color === c ? 'border-slate-800 dark:border-white scale-110' : 'border-transparent'}`} style={{ backgroundColor: c }} />
        ))}
      </div>
    </div>
  )
}
