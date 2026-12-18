import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { getMetadata, ref } from 'firebase/storage'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setBusiness } from '../lib/business'
import { BIZ, BUSINESS_ID, resetEmulator } from '../test/emulatorDb'
import type { ReceiptItem } from '../types'
import { addReceipt, deleteReceipt, newReceiptId, updateReceipt, uploadReceiptPhoto, type ReceiptFields } from './receiptService'

vi.mock('../lib/firebase', async () => {
  const { createEmulatorDb } = await import('../test/emulatorDb')
  return { ...createEmulatorDb(), auth: {} }
})

const { db, storage } = await import('../lib/firebase')
setBusiness({ id: BUSINESS_ID, name: 'Alder Builders' })

async function data(path: string) {
  return (await getDoc(doc(db, path))).data()
}

const photoExists = (path: string) => getMetadata(ref(storage, path)).then(() => true, () => false)

const items: ReceiptItem[] = [
  { name: 'Studs', amount: 60, jobId: 'alder' },
  { name: 'Screws', amount: 25, jobId: 'alder' },
  { name: 'Roller', amount: 15, jobId: 'shop' },
  { name: 'Gloves', amount: 0, jobId: null },
]
const saved = { store: 'Hardware Co', date: '2026-10-29', tax: 8, total: 108, items, note: '' }
const fields: ReceiptFields = { ...saved, paidBy: null }
const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' })

beforeEach(resetEmulator)

describe('receipt service', () => {
  it('uploads the photo, then saves the receipt with its job IDs', async () => {
    const id = newReceiptId()
    const photoPath = await uploadReceiptPhoto(id, jpeg)
    expect(photoPath).toBe(`${BIZ}/receipts/${id}.jpg`)
    expect(await addReceipt(id, fields, photoPath)).toBe(true)
    expect(await data(`${BIZ}/receipts/${id}`)).toMatchObject({ ...saved, jobIds: ['alder', 'shop'], photoPath })
    expect(await photoExists(photoPath!)).toBe(true)
  })

  it('saves a receipt typed in without a photo', async () => {
    const id = newReceiptId()
    expect(await addReceipt(id, fields, null)).toBe(true)
    expect(await data(`${BIZ}/receipts/${id}`)).not.toHaveProperty('photoPath')
    expect(await data(`${BIZ}/receipts/${id}`)).not.toHaveProperty('paidBy')
  })

  it('a reimbursement names the employee who paid, and can be switched back to the business', async () => {
    await setDoc(doc(db, `${BIZ}/employees/sam`), { name: 'Sam', hourlyRate: 30, createdAt: serverTimestamp() })
    const id = newReceiptId()
    expect(await addReceipt(id, { ...fields, paidBy: 'sam' }, null)).toBe(true)
    expect(await data(`${BIZ}/receipts/${id}`)).toMatchObject({ paidBy: 'sam' })
    expect(await updateReceipt(id, fields)).toBe(true)
    expect(await data(`${BIZ}/receipts/${id}`)).not.toHaveProperty('paidBy')
    expect(await updateReceipt(id, { ...fields, paidBy: 'sam' })).toBe(true)
    expect(await data(`${BIZ}/receipts/${id}`)).toMatchObject({ paidBy: 'sam' })
  })

  it('an employee’s reimbursements can be listed', async () => {
    await setDoc(doc(db, `${BIZ}/employees/sam`), { name: 'Sam', hourlyRate: 30, createdAt: serverTimestamp() })
    const theirs = newReceiptId()
    await addReceipt(theirs, { ...fields, paidBy: 'sam' }, null)
    await addReceipt(newReceiptId(), fields, null)
    const found = await getDocs(query(collection(db, `${BIZ}/receipts`), where('paidBy', '==', 'sam')))
    expect(found.docs.map(d => d.id)).toEqual([theirs])
  })

  it('re-tagging lines updates the job IDs', async () => {
    const id = newReceiptId()
    await addReceipt(id, fields, null)
    const retagged = items.map(i => ({ ...i, jobId: i.jobId === 'shop' ? 'oak' : i.jobId }))
    expect(await updateReceipt(id, { ...fields, items: retagged, note: 'Fixed' })).toBe(true)
    expect(await data(`${BIZ}/receipts/${id}`)).toMatchObject({ jobIds: ['alder', 'oak'], note: 'Fixed' })
  })

  it('deleting a receipt removes its photo too', async () => {
    const id = newReceiptId()
    const photoPath = await uploadReceiptPhoto(id, jpeg)
    await addReceipt(id, fields, photoPath)
    expect(await deleteReceipt({ id, photoPath: photoPath! })).toBe(true)
    expect(await data(`${BIZ}/receipts/${id}`)).toBeUndefined()
    expect(await photoExists(photoPath!)).toBe(false)
  })
})
