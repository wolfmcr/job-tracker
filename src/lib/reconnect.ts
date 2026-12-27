import { disableNetwork, enableNetwork, type Firestore } from 'firebase/firestore'
import { record } from './diagnostics'

// Away from the screen for less than this (a quick look at another app) leaves the connection alone
export const AWAY_MS = 10_000
// Restarts closer together than this are skipped: the last one hasn't had time to work yet
export const RESTART_GAP_MS = 5_000

let target: Firestore | null = null
let restarting = false
let lastRestart = -Infinity

// A phone suspends an app it isn't showing, and switches between wifi and mobile data, and the
// connection to Firestore can come back dead without the SDK noticing for a minute or more. Saves
// made meanwhile sit unsent and listeners go quiet. Restarting the connection gets them through
// straight away. Pending writes and listeners carry over a restart; while it's down they're served
// from what's already loaded, so nothing on screen flickers or empties.
export async function restartConnection(reason: string) {
  if (!target || restarting || Date.now() - lastRestart < RESTART_GAP_MS) return
  restarting = true
  lastRestart = Date.now()
  record(`restarting connection: ${reason}`)
  const log = (error: unknown) => console.error('[reconnect] failed', error)
  await disableNetwork(target).catch(log)
  // Always turned back on, even if turning it off failed, or the app could be stuck offline
  await enableNetwork(target).catch(log)
  restarting = false
}

export function reconnectOnResume(db: Firestore) {
  target = db
  let hiddenAt: number | null = null

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now()
      return
    }
    const away = hiddenAt === null ? 0 : Date.now() - hiddenAt
    hiddenAt = null
    if (away >= AWAY_MS) void restartConnection('back on screen')
  })
  window.addEventListener('online', () => void restartConnection('network back'))
  // Switching between wifi and mobile data leaves the browser "online" throughout, so the event
  // above never fires; Android's browser reports the switch here
  const connection = (navigator as Navigator & { connection?: EventTarget }).connection
  connection?.addEventListener('change', () => void restartConnection('network changed'))
}
