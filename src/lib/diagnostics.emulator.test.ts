import { addDoc, collection } from 'firebase/firestore'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { clearEmulator, createEmulatorDb } from '../test/emulatorDb'
import { PROJECT_ID } from '../test/rulesEnv'

// What the browser provides, which these tests run without
const stored = new Map<string, string>()
vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }))
vi.stubGlobal('window', new EventTarget())
vi.stubGlobal('localStorage', {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => { stored.set(key, value) },
  removeItem: (key: string) => { stored.delete(key) },
})

const { db } = createEmulatorDb()
const { saveRecovered, saveStuck, startDiagnostics } = await import('./diagnostics')

// Reads past the rules, which don't let the app read reports back
async function reports(): Promise<{ events: string[] }[]> {
  const response = await fetch(
    `http://127.0.0.1:8088/v1/projects/${PROJECT_ID}/databases/(default)/documents/diagnostics`,
    { headers: { Authorization: 'Bearer owner' } },
  )
  const { documents = [] } = await response.json()
  return documents.map((d: { fields: { events: { arrayValue: { values: { stringValue: string }[] } } } }) => ({
    events: d.fields.events.arrayValue.values.map(v => v.stringValue),
  }))
}

beforeAll(clearEmulator)

// Against the real Firestore SDK: its connection log is captured, and the report passes the rules
describe('diagnostics with the real SDK', () => {
  it('records the connection log, without tokens, and sends it once saving works', async () => {
    startDiagnostics(db)
    await addDoc(collection(db, 'jobs'), { name: 'x' }).catch(() => {}) // the rules turn this down; it's only for the log
    saveStuck()
    saveRecovered()
    await vi.waitFor(async () => expect(await reports()).toHaveLength(1), { timeout: 10_000 })
    const [{ events }] = await reports()
    expect(events.some(e => e.includes('Write') && e.includes('stream'))).toBe(true)
    // The emulator's sign-in token is in the log Firestore writes, and must not be kept
    expect(events.join('\n')).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}/)
    expect(stored.size).toBe(0)
  })
})
