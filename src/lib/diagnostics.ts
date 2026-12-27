import { onLog } from 'firebase/app'
import { addDoc, collection, serverTimestamp, setLogLevel, type Firestore } from 'firebase/firestore'

// A short record of what the connection to Firestore was doing, kept in memory. When a save gets
// stuck, the record is sent to `diagnostics` once saving works again, so the cause can be read there
// instead of guessed at. It's also kept on the phone until then, in case the app is closed first.

export const MAX_EVENTS = 500
const MAX_TEXT = 300
export const PENDING_KEY = 'diagnostics.pending'

const events: string[] = []
let db: Firestore | null = null
let sending = false

// Sign-in and App Check tokens appear in Firestore's debug log; long runs of token-like characters
// are blanked out so they're never stored
function clean(text: string) {
  return text.replace(/[A-Za-z0-9_\-.+=]{40,}/g, '[…]').slice(0, MAX_TEXT)
}

function time() {
  const now = new Date()
  return now.toTimeString().slice(0, 8) + '.' + String(now.getMilliseconds()).padStart(3, '0')
}

export function record(message: string) {
  events.push(`${time()} ${clean(message)}`)
  if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS)
}

function network() {
  const connection = (navigator as Navigator & { connection?: { type?: string; effectiveType?: string; rtt?: number; downlink?: number } }).connection
  if (!connection) return 'unknown'
  return `type=${connection.type ?? '?'} effective=${connection.effectiveType ?? '?'} rtt=${connection.rtt ?? '?'} downlink=${connection.downlink ?? '?'}`
}

export function describeNetwork() {
  return `${navigator.onLine ? 'online' : 'offline'} ${network()}`
}

function report(reason: string) {
  return {
    reason,
    version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'unknown',
    userAgent: navigator.userAgent.slice(0, 300),
    network: describeNetwork(),
    events: [...events],
  }
}

function savePending(value: ReturnType<typeof report> | null) {
  try {
    if (value) localStorage.setItem(PENDING_KEY, JSON.stringify(value))
    else localStorage.removeItem(PENDING_KEY)
  } catch { /* private mode or storage full: the copy in memory still gets sent */ }
}

function loadPending(): ReturnType<typeof report> | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

// A save has been slow: keep what's been recorded so far, in case it never gets through
export function saveStuck() {
  record(`save stuck; ${describeNetwork()}`)
  savePending(report('save stuck'))
}

// Saving works again: send the record of the stuck save, now including how it came back
export function saveRecovered() {
  record(`save got through; ${describeNetwork()}`)
  savePending(report('save stuck'))
  void sendPending()
}

// Sends a record left from a stuck save, if there is one. Called once saving is known to work,
// and after signing in in case the app was closed before it could be sent.
export async function sendPending() {
  const pending = loadPending()
  if (!db || !pending || sending) return
  sending = true
  try {
    await addDoc(collection(db, 'diagnostics'), { ...pending, createdAt: serverTimestamp() })
    savePending(null)
  } catch (error) {
    // Left on the phone to try again next time; never shown to the user
    console.error('[diagnostics] couldn’t send', error)
  } finally {
    sending = false
  }
}

export function startDiagnostics(firestore: Firestore) {
  db = firestore
  // Firestore only writes its connection details to the log at debug level
  setLogLevel('debug')
  onLog(({ level, message }) => {
    // Its local bookkeeping says nothing about the connection and would crowd the rest out
    if (message.includes('MemoryPersistence Starting transaction')) return
    const text = message.replace(/^Firestore \([^)]*\): /, '')
    record(level === 'debug' ? text : `${level.toUpperCase()} ${text}`)
  }, { level: 'debug' })

  document.addEventListener('visibilitychange', () => record(`app ${document.visibilityState}`))
  window.addEventListener('online', () => record('browser says online'))
  window.addEventListener('offline', () => record('browser says offline'))
  const connection = (navigator as Navigator & { connection?: EventTarget }).connection
  connection?.addEventListener('change', () => record(`network changed: ${network()}`))
  record(`app started; ${describeNetwork()}`)
}
