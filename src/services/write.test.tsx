import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toaster } from '../components/layout/Toaster'
import { SAVE_FAILED, SAVE_LANDED, SAVE_SLOW, SAVE_TIMEOUT_MS, upload, UPLOAD_SLOW, UPLOAD_TIMEOUT_MS, write } from './write'

// A save the test finishes when it chooses
function deferred() {
  let resolve!: () => void
  let reject!: (error: Error) => void
  const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  render(<Toaster />)
})
afterEach(() => {
  act(() => { vi.runAllTimers() }) // let any toasts expire so tests don't leak into each other
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('write', () => {
  it('resolves true once the server confirms, with no message', async () => {
    await expect(write(Promise.resolve())).resolves.toBe(true)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('resolves false and tells the user when the server rejects the write', async () => {
    let result: boolean | undefined
    await act(async () => { result = await write(Promise.reject(new Error('permission-denied'))) })
    expect(result).toBe(false)
    expect(screen.getByText(SAVE_FAILED)).toBeInTheDocument()
  })

  it('says it’s still trying once a save is slow, and resolves false', async () => {
    const slow = deferred()
    const pending = write(slow.promise)
    act(() => { vi.advanceTimersByTime(SAVE_TIMEOUT_MS - 1) })
    expect(screen.queryByText(SAVE_SLOW)).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(1) })
    await expect(pending).resolves.toBe(false)
    expect(screen.getByText(SAVE_SLOW)).toBeInTheDocument()
    await act(async () => { slow.resolve() }) // Saves that are still waiting are counted across tests
  })

  it('says the changes are saved once every slow save has landed', async () => {
    const first = deferred()
    const second = deferred()
    void write(first.promise)
    void write(second.promise)
    act(() => { vi.advanceTimersByTime(SAVE_TIMEOUT_MS) })
    await act(async () => { first.resolve() })
    expect(screen.queryByText(SAVE_LANDED)).not.toBeInTheDocument()
    await act(async () => { second.resolve() })
    expect(screen.getByText(SAVE_LANDED)).toBeInTheDocument()
  })

  it('says a slow save failed if the server then rejects it, not that it saved', async () => {
    const slow = deferred()
    void write(slow.promise)
    act(() => { vi.advanceTimersByTime(SAVE_TIMEOUT_MS) })
    await act(async () => { slow.reject(new Error('permission-denied')) })
    expect(screen.getByText(SAVE_FAILED)).toBeInTheDocument()
    expect(screen.queryByText(SAVE_LANDED)).not.toBeInTheDocument()
    // A later slow save that lands is still confirmed, so the count wasn't left off by one
    act(() => { vi.runAllTimers() })
    const next = deferred()
    void write(next.promise)
    act(() => { vi.advanceTimersByTime(SAVE_TIMEOUT_MS) })
    await act(async () => { next.resolve() })
    expect(screen.getByText(SAVE_LANDED)).toBeInTheDocument()
  })

  it('a save that’s quick says nothing', async () => {
    const quick = deferred()
    const pending = write(quick.promise)
    await act(async () => { quick.resolve() })
    await expect(pending).resolves.toBe(true)
    act(() => { vi.advanceTimersByTime(SAVE_TIMEOUT_MS) })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('a photo upload waits longer, then gives up and says it didn’t upload', async () => {
    const pending = upload(new Promise(() => {}))
    act(() => { vi.advanceTimersByTime(SAVE_TIMEOUT_MS) })
    expect(screen.queryByText(UPLOAD_SLOW)).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(UPLOAD_TIMEOUT_MS - SAVE_TIMEOUT_MS) })
    await expect(pending).resolves.toBe(false)
    expect(screen.getByText(UPLOAD_SLOW)).toBeInTheDocument()
  })

  it('a photo upload the server rejects resolves false and says so', async () => {
    let result: boolean | undefined
    await act(async () => { result = await upload(Promise.reject(new Error('unauthorized'))) })
    expect(result).toBe(false)
    expect(screen.getByText(SAVE_FAILED)).toBeInTheDocument()
  })

  it('doesn’t stack the same message when several writes fail together', async () => {
    await act(async () => {
      await Promise.all([write(Promise.reject(new Error('a'))), write(Promise.reject(new Error('b')))])
    })
    expect(screen.getAllByText(SAVE_FAILED)).toHaveLength(1)
  })
})
