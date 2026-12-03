import { collection, disableNetwork, enableNetwork, onSnapshot, type QuerySnapshot } from 'firebase/firestore'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BIZ, BUSINESS_ID, resetEmulator } from '../test/emulatorDb'
import { setBusiness } from './business'

vi.mock('./firebase', async () => {
  const { createEmulatorDb } = await import('../test/emulatorDb')
  return { ...createEmulatorDb(), auth: {} }
})

const { db } = await import('./firebase')
const { addJob } = await import('../services/jobService')
setBusiness({ id: BUSINESS_ID, name: 'Alder Builders' })

beforeEach(resetEmulator)

const job = (name: string) => ({ name, address: '', color: '#ff0000', clientName: '', clientPhone: '' })

// What reconnectOnResume does, checked against the real Firestore SDK: a restart mustn't lose a save
// or blank what's on screen
describe('restarting the connection', () => {
  it('keeps a save made while the connection was down, and sends it once it’s back', async () => {
    const seen: QuerySnapshot[] = []
    const unsubscribe = onSnapshot(collection(db, BIZ, 'jobs'), { includeMetadataChanges: true }, snap => seen.push(snap))
    await addJob(job('Alder St'))

    await disableNetwork(db)
    let saved = false
    const pending = addJob(job('Oak Ave')).then(result => { saved = result })
    await vi.waitFor(() => expect(seen.at(-1)!.docs.map(d => d.data().name).sort()).toEqual(['Alder St', 'Oak Ave']))
    expect(saved).toBe(false)

    await enableNetwork(db)
    await pending
    expect(saved).toBe(true)
    await vi.waitFor(() => expect(seen.at(-1)!.metadata.fromCache).toBe(false))
    expect(seen.at(-1)!.docs).toHaveLength(2)
    // The list never went empty on screen along the way
    expect(seen.filter(snap => snap.docs.length === 0 && seen.indexOf(snap) > 0)).toHaveLength(0)
    unsubscribe()
  })
})
