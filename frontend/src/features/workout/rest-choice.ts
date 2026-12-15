/** The rest times offered, in seconds. All fit in a lock-screen notification (rest-push.ts). */
export const REST_OPTIONS = [60, 90, 120, 150, 180, 240] as const

export const REST_STORAGE_KEY = 'gym-tracker:rest-seconds:v1'

/** The rest chosen in the last workout on this device, or null when none was. */
export function loadLastRest(): number | null {
  try {
    const seconds = Number(window.localStorage.getItem(REST_STORAGE_KEY))
    return REST_OPTIONS.find((option) => option === seconds) ?? null
  } catch {
    return null
  }
}

export function saveLastRest(seconds: number): void {
  try {
    window.localStorage.setItem(REST_STORAGE_KEY, String(seconds))
  } catch {
    // Private browsing: the next workout suggests the goal's rest again.
  }
}
