import { beforeEach, describe, expect, it, vi } from 'vitest'

const firestore = vi.hoisted(() => ({
  addDoc: vi.fn(),
  collection: vi.fn((_db: unknown, name: string) => name),
  serverTimestamp: vi.fn(() => 'now'),
  setLogLevel: vi.fn(),
}))
const app = vi.hoisted(() => ({ onLog: vi.fn() }))
vi.mock('firebase/firestore', () => firestore)
vi.mock('firebase/app', () => app)

const { MAX_EVENTS, PENDING_KEY, record, saveRecovered, saveStuck, sendPending, startDiagnostics } = await import('./diagnostics')

startDiagnostics({} as never)
const firebaseLog = app.onLog.mock.calls[0][0] as (entry: { level: string; message: string }) => void
const logLevel = firestore.setLogLevel.mock.calls[0]?.[0]

const sent = () => firestore.addDoc.mock.calls.map(call => call[1])

beforeEach(() => {
  localStorage.clear()
  firestore.addDoc.mockReset().mockResolvedValue({})
})

describe('diagnostics', () => {
  it('turns on Firestore’s connection log and records it', async () => {
    expect(logLevel).toBe('debug')
    firebaseLog({ level: 'debug', message: 'RPC Write stream 3 transport opened.' })
    firebaseLog({ level: 'warn', message: 'Could not reach Cloud Firestore backend.' })
    saveStuck()
    saveRecovered()
    await vi.waitFor(() => expect(sent()).toHaveLength(1))
    const events: string[] = sent()[0].events
    expect(events.some(e => /^\d\d:\d\d:\d\d\.\d{3} RPC Write stream 3 transport opened\.$/.test(e))).toBe(true)
    expect(events.some(e => e.endsWith('WARN Could not reach Cloud Firestore backend.'))).toBe(true)
    expect(sent()[0]).toMatchObject({ reason: 'save stuck', createdAt: 'now' })
  })

  it('never keeps sign-in tokens', async () => {
    record('headers {"Authorization":"Bearer eyJhbGciOiJSUzI1NiIsImtpZCI6IjE2.eyJpc3MiOiJodHRwczovL3NlY3VyZX.sig_abc-DEF"}')
    saveStuck()
    const kept = localStorage.getItem(PENDING_KEY)!
    expect(kept).not.toContain('eyJ')
    expect(kept).toContain('Bearer […]')
  })

  it('keeps only the latest events', async () => {
    for (let i = 0; i < MAX_EVENTS + 50; i++) record(`event ${i}`)
    saveStuck()
    const events: string[] = JSON.parse(localStorage.getItem(PENDING_KEY)!).events
    expect(events).toHaveLength(MAX_EVENTS)
    expect(events.at(-1)).toContain('save stuck')
  })

  it('a record left from last time is sent after signing in, then removed', async () => {
    saveStuck()
    await sendPending()
    expect(sent()).toHaveLength(1)
    expect(localStorage.getItem(PENDING_KEY)).toBeNull()
    await sendPending()
    expect(sent()).toHaveLength(1)
  })

  it('a record that couldn’t be sent is kept for next time', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    firestore.addDoc.mockRejectedValue(new Error('unavailable'))
    saveStuck()
    await sendPending()
    expect(localStorage.getItem(PENDING_KEY)).not.toBeNull()
  })

  it('nothing is sent when no save got stuck', async () => {
    await sendPending()
    expect(sent()).toHaveLength(0)
  })
})
