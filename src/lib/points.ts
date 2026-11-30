import { monthKey } from './utils'
import type { PointEvent } from '../types'

/** Points a student earned in the given month (defaults to the current one). */
export function monthPoints(studentId: string, events: PointEvent[], month = monthKey()) {
  return events
    .filter((e) => e.studentId === studentId && e.month === month)
    .reduce((s, e) => s + e.points, 0)
}

/** All points a student ever earned (including deductions). */
export function totalPoints(studentId: string, events: PointEvent[]) {
  return events.filter((e) => e.studentId === studentId).reduce((s, e) => s + e.points, 0)
}

/** Sum of a set of point events, optionally limited to one month. */
export function sumPoints(events: PointEvent[], month?: string) {
  return events
    .filter((e) => !month || e.month === month)
    .reduce((s, e) => s + e.points, 0)
}

/** Format a signed point value the way it is shown in bubbles and chips. */
export function signedPoints(points: number) {
  return points > 0 ? `+${points}` : String(points)
}
