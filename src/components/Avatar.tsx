// 21 kid characters in one style, drawn full body and keyed to transparent
// WebP. 16–21 are boys added later; every character also has a square
// portrait in public/avatars for the header, picker and leaderboard.
// Legacy monster keys 0–7 map straight onto characters 0–7.
export const AVATAR_COUNT = 21

export function randomAvatar(): number {
  return Math.floor(Math.random() * AVATAR_COUNT)
}

// The pastel wall each portrait was drawn on. The board paints the student's
// scene with the same colour, so the photo melts into the card instead of
// sitting in a visible frame.
const SCENES = [
  '#d0e0e8', '#f8e8a8', '#e0d0e8', '#f8c8d0', '#d8e8c0',
  '#c0d8a8', '#f8d8c0', '#b0d8d0', '#f8b8b0', '#c8e0d8',
  '#f0e8c8', '#b8d8e8', '#c8c0d8', '#f0d0b8', '#f0c8c8',
  '#d4e2ea', '#f0e2c0', '#e2d2e6', '#f6d2cc', '#cfe0cf', '#e6d8c8',
]

export function avatarScene(variant: number): string {
  return SCENES[normalizeAvatar(variant) % SCENES.length]
}

/** The same child drawn full-body, transparent, standing (for the board). */
export function avatarFigure(variant: number): string {
  return `/avatars/full/avatar-${normalizeAvatar(variant) + 1}.webp`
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
      <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">الشخصية</p>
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
