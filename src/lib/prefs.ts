import { useCallback, useEffect, useState } from 'react'

// How the class board is displayed. Kept on the device (not in Firestore):
// it is a view preference, not class data.
export interface DisplayPrefs {
  /** what the bubble under each student shows */
  bubble: 'month' | 'total' | 'hidden'
  /** avatar diameter in px */
  avatarSize: number
  /** board order */
  order: 'name' | 'points'
}

const KEY = 'sabeel-display-prefs'

const DEFAULTS: DisplayPrefs = {
  bubble: 'month',
  avatarSize: 64,
  order: 'name',
}

function read(): DisplayPrefs {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULTS
    const parsed = JSON.parse(raw) as Partial<DisplayPrefs>
    return {
      bubble: parsed.bubble === 'total' || parsed.bubble === 'hidden' ? parsed.bubble : 'month',
      avatarSize: Math.min(96, Math.max(40, Number(parsed.avatarSize) || DEFAULTS.avatarSize)),
      order: parsed.order === 'points' ? 'points' : 'name',
    }
  } catch {
    return DEFAULTS
  }
}

export function useDisplayPrefs() {
  const [prefs, setPrefs] = useState<DisplayPrefs>(read)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs))
    } catch {
      /* ignore */
    }
  }, [prefs])

  const update = useCallback((patch: Partial<DisplayPrefs>) => {
    setPrefs((p) => ({ ...p, ...patch }))
  }, [])

  return { prefs, update }
}
