// 9 Disney-style kid characters (boys and girls, including two hijab girls),
// generated as one 3×3 sheet and cropped into individual portraits.
// The teacher picks one per student (with a random-pick button as well).
// Legacy monster keys 0–7 map straight onto characters 0–7.
export const AVATAR_COUNT = 9

export function randomAvatar(): number {
  return Math.floor(Math.random() * AVATAR_COUNT)
}

export function normalizeAvatar(v: number): number {
  const n = Number.isFinite(v) ? Math.floor(v) : 0
  return ((n % AVATAR_COUNT) + AVATAR_COUNT) % AVATAR_COUNT
}

export function Avatar({ variant = 0, color, size = 56, className = '' }: { variant?: number; color?: string; size?: number; className?: string }) {
  const v = normalizeAvatar(variant)
  return (
    <img
      src={`/avatars/avatar-${v + 1}.jpg`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      className={`rounded-full object-cover shadow-sm ${className}`}
      style={{ width: size, height: size, boxShadow: color ? `0 0 0 2px ${color}` : undefined }}
    />
  )
}

// The teacher picks the student's character from the 9 kid portraits.
export function AvatarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <p className="text-sm font-semibold mb-2">اختار شخصية الطالب</p>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: AVATAR_COUNT }).map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onChange(i)}
            aria-label={`شخصية ${i + 1}`}
            className={`rounded-full border-2 p-0.5 transition ${value === i ? 'border-sky-500 scale-110 shadow-md' : 'border-transparent hover:border-sky-300'}`}
          >
            <Avatar variant={i} size={48} />
          </button>
        ))}
      </div>
    </div>
  )
}
