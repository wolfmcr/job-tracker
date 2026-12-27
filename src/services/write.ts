import { saveRecovered, saveStuck } from '../lib/diagnostics'
import { restartConnection } from '../lib/reconnect'
import { showToast } from '../lib/toast'

// A save takes well under a second on a working connection. One still waiting after this is likely
// stuck on a connection the phone has quietly dropped, so the connection is restarted.
export const STALL_MS = 5_000

// Long enough for a slow connection; a save still unconfirmed after this means the connection is struggling
export const SAVE_TIMEOUT_MS = 15_000
// Photo uploads carry far more data than a Firestore write, so a slow phone connection needs longer
export const UPLOAD_TIMEOUT_MS = 120_000

export const SAVE_FAILED = 'Couldn’t save that change. Please try again.'
export const SAVE_SLOW = 'Can’t reach the server yet. Still trying to save…'
export const SAVE_LANDED = 'Connected again. Your changes are saved.'
export const UPLOAD_SLOW = 'Can’t reach the server. The photo didn’t upload.'

// Saves that have been reported slow and haven't landed or failed yet
let slowSaves = 0

// Every Firestore write goes through here. Changes show on screen straight away (Firestore applies
// them locally first), so callers don't wait; if the server rejects the write the user is told.
// Firestore keeps retrying a write it hasn't got through, so a slow one isn't given up on: the user
// hears it's still trying, then that it saved once every slow one has landed. Resolves to whether it
// saved, or false once it's slow.
export function write(operation: Promise<unknown>): Promise<boolean> {
  return new Promise(resolve => {
    let slow = false
    const stall = setTimeout(() => void restartConnection('a save is waiting'), STALL_MS)
    const timer = setTimeout(() => {
      slow = true
      slowSaves++
      saveStuck()
      void restartConnection('a save is still waiting')
      showToast(SAVE_SLOW)
      resolve(false)
    }, SAVE_TIMEOUT_MS)
    // Once the last slow save has been answered either way, the connection works again
    const settled = () => {
      clearTimeout(stall)
      clearTimeout(timer)
      if (!slow || --slowSaves > 0) return false
      saveRecovered()
      return true
    }
    operation.then(
      () => {
        if (settled()) showToast(SAVE_LANDED)
        resolve(true)
      },
      (error: unknown) => {
        settled()
        console.error('[write] failed', error)
        showToast(SAVE_FAILED)
        resolve(false)
      },
    )
  })
}

// Photo uploads: the caller needs an answer to carry on with the receipt, so after the timeout this
// gives up and says so. Resolves to whether it uploaded in time.
export function upload(operation: Promise<unknown>): Promise<boolean> {
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      showToast(UPLOAD_SLOW)
      resolve(false)
    }, UPLOAD_TIMEOUT_MS)
    operation.then(
      () => {
        clearTimeout(timer)
        resolve(true)
      },
      (error: unknown) => {
        clearTimeout(timer)
        console.error('[upload] failed', error)
        showToast(SAVE_FAILED)
        resolve(false)
      },
    )
  })
}
