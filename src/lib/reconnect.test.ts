import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const calls: string[] = []
const firestore = vi.hoisted(() => ({
  disableNetwork: vi.fn(),
  enableNetwork: vi.fn(),
}))
vi.mock('firebase/firestore', () => firestore)

const { AWAY_MS, reconnectOnResume } = await import('./reconnect')

let visibility: DocumentVisibilityState = 'visible'
Object.defineProperty(document, 'visibilityState', { get: () => visibility })

function setVisibility(state: DocumentVisibilityState) {
  visibility = state
  document.dispatchEvent(new Event('visibilitychange'))
}

const flush = () => vi.advanceTimersByTimeAsync(0)

// Listeners pile up on document and window across tests, so it's set up once
reconnectOnResume({} as never)

beforeEach(() => {
  vi.useFakeTimers()
  calls.length = 0
  firestore.disableNetwork.mockReset().mockImplementation(async () => { calls.push('off') })
  firestore.enableNetwork.mockReset().mockImplementation(async () => { calls.push('on') })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('reconnectOnResume', () => {
  it('restarts the connection when the app comes back after a while away', async () => {
    setVisibility('hidden')
    vi.advanceTimersByTime(AWAY_MS)
    setVisibility('visible')
    await flush()
    expect(calls).toEqual(['off', 'on'])
  })

  it('leaves it alone after a quick look at another app', async () => {
    setVisibility('hidden')
    vi.advanceTimersByTime(AWAY_MS - 1)
    setVisibility('visible')
    await flush()
    expect(calls).toEqual([])
  })

  it('restarts it when the phone’s network comes back', async () => {
    window.dispatchEvent(new Event('online'))
    await flush()
    expect(calls).toEqual(['off', 'on'])
  })

  it('doesn’t start a second restart while one is under way', async () => {
    window.dispatchEvent(new Event('online'))
    window.dispatchEvent(new Event('online'))
    await flush()
    expect(calls).toEqual(['off', 'on'])
  })

  it('turns the connection back on even if turning it off failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    firestore.disableNetwork.mockRejectedValue(new Error('boom'))
    window.dispatchEvent(new Event('online'))
    await flush()
    expect(calls).toEqual(['on'])
    // And it isn't stuck thinking a restart is still under way
    window.dispatchEvent(new Event('online'))
    await flush()
    expect(calls).toEqual(['on', 'on'])
  })
})
