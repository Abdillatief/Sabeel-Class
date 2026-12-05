export function monthKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function dateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1, 1)
  return d.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })
}

/** Normalise a parent phone number to international digits (no '+') for wa.me.
 *  Handles: +20..., 0020..., 00..., and a bare national number with the
 *  country code the teacher entered (default Egypt 20, editable per student).
 *  A leading '0' is stripped only when a country code is supplied — the
 *  number is never silently assumed Egyptian beyond the teacher's own choice.
 */
export function normalizePhone(raw: string | undefined, countryCode = '20'): string {
  if (!raw) return ''
  let s = raw.replace(/[^\d+]/g, '')
  if (s.startsWith('+')) return s.slice(1)
  if (s.startsWith('00')) return s.slice(2)
  if (s.startsWith('0')) return `${countryCode}${s.slice(1)}`
  if (s.startsWith(countryCode)) return s
  return `${countryCode}${s}`
}

export function whatsappLink(phone: string | undefined, countryCode = '20', text = ''): string | null {
  const digits = normalizePhone(phone, countryCode)
  if (!digits) return null
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

export function downloadTextFile(filename: string, text: string, mime = 'text/csv;charset=utf-8', bom = true) {
  // The BOM makes Excel read Arabic CSV correctly; JSON must not have one.
  const blob = new Blob([bom ? '\ufeff' + text : text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

/**
 * Numbers typed on an Arabic keyboard arrive as Arabic-Indic digits (٥) or
 * Persian ones (۵). A <input type="number"> silently drops them — the field
 * just stays empty — so every number field in the app is a text field with
 * inputMode="numeric" and passes its value through here.
 */
export function toEnglishDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u066b\u066c\u060c]/g, '.')
}

/** A typed number that accepts Arabic digits, a stray sign and spaces. */
export function parseNumberInput(input: string, fallback = 0): number {
  const cleaned = toEnglishDigits(String(input ?? '')).replace(/[^\d.-]/g, '')
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : fallback
}

/** Shared rank on ties: 10, 10, 8 -> ranks 1, 1, 3 */
export function rankRows<T extends { points: number }>(rows: T[]): Array<T & { rank: number }> {
  const sorted = [...rows].sort((a, b) => b.points - a.points)
  let rank = 0
  let prev = Number.NaN
  return sorted.map((row, i) => {
    if (row.points !== prev) rank = i + 1
    prev = row.points
    return { ...row, rank }
  })
}
