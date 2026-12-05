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

/** The month and lifetime totals of every student, summed in ONE pass.
 *
 * The board draws a whole class at once, so calling monthPoints()/totalPoints()
 * per card scanned the entire event history once per student, twice — on a
 * phone with a few thousand events that was the lag when the board opened,
 * when points changed, and on every keystroke in the search box. */
export interface StudentTotals { month: number; total: number }

export function totalsByStudent(events: PointEvent[], month = monthKey()): Map<string, StudentTotals> {
  const out = new Map<string, StudentTotals>()
  for (const e of events) {
    const row = out.get(e.studentId)
    if (row) {
      row.total += e.points
      if (e.month === month) row.month += e.points
    } else {
      out.set(e.studentId, { month: e.month === month ? e.points : 0, total: e.points })
    }
  }
  return out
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
