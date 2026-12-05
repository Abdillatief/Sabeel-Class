import type { CSSProperties } from 'react'
import { FX, type FxId } from '../lib/skillFx'

// A screen-wide cheer when points are awarded: a +N, a ring, and a handful of
// paper bits. It renders in its own fixed layer above the app, so it is always
// the same effect whether it was fired from the board, the student panel or
// the skill editor's preview, and it never blocks the next tap.
//
// Every piece is a plain CSS shape (no blur filters, no images): on a phone the
// whole thing costs one composited layer.
export function AwardBurst({ burst }: { burst: { key: number; points: number; skill: string; fx: FxId } }) {
  const fx = FX[burst.fx]
  const palette = [fx.color, '#fbbf24', '#34d399', '#f472b6', '#a78bfa']
  return (
    <div
      key={burst.key}
      aria-hidden
      className={`skill-fx fx-${burst.fx} pointer-events-none fixed inset-0 z-[70] overflow-hidden`}
      style={{ '--fx': fx.color } as CSSProperties}
    >
      <span className="fx-glow" />
      <span className="fx-ring" />
      <span className="fx-ring fx-ring-late" />
      <span className="fx-emblem" />
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="fx-ray" style={{ rotate: `${i * 45}deg` } as CSSProperties} />
      ))}
      <div className="award-pop relative z-10 flex flex-col items-center">
        <span className="fx-num tabular-nums">{burst.points > 0 ? `+${burst.points}` : burst.points}</span>
        <span className="fx-pill">{burst.skill}</span>
      </div>
      {burst.points > 0 && Array.from({ length: 14 }).map((_, i) => (
        <span
          key={i}
          className="burst-piece"
          style={{
            left: '50%',
            top: '48%',
            backgroundColor: palette[i % palette.length],
            animationDelay: `${(i % 6) * 25}ms`,
            '--dx': `${(i % 2 === 0 ? 1 : -1) * (18 + ((i * 17) % 90))}px`,
            '--dy': `${-50 - ((i * 23) % 110)}px`,
            '--rot': `${(i * 47) % 360}deg`,
          } as CSSProperties}
        />
      ))}
    </div>
  )
}
