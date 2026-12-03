import { disableNetwork, enableNetwork, type Firestore } from 'firebase/firestore'

// Away from the screen for less than this (a quick look at another app) leaves the connection alone
export const AWAY_MS = 10_000

// A phone suspends an app it isn't showing, and the connection to Firestore can come back dead
// without the SDK noticing for a minute or more. Saves made meanwhile sit unsent and listeners go
// quiet. Restarting the connection when the app is back on screen, or the network comes back, gets
// them through straight away. Pending writes and listeners carry over a restart; while it's down
// they're served from what's already loaded, so nothing on screen flickers or empties.
export function reconnectOnResume(db: Firestore) {
  let hiddenAt: number | null = null
  let restarting = false

  async function restart() {
    if (restarting) return
    restarting = true
    const log = (error: unknown) => console.error('[reconnect] failed', error)
    await disableNetwork(db).catch(log)
    // Always turned back on, even if turning it off failed, or the app could be stuck offline
    await enableNetwork(db).catch(log)
    restarting = false
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now()
      return
    }
    const away = hiddenAt === null ? 0 : Date.now() - hiddenAt
    hiddenAt = null
    if (away >= AWAY_MS) void restart()
  })
  window.addEventListener('online', () => void restart())
}
