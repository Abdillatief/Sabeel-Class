// 9 Disney-style kid characters (boys and girls, including two hijab girls),
// generated as one 3×3 sheet and cropped into individual portraits.
// A student gets one at random — the teacher never picks.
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
