import { orderBy, query, where } from 'firebase/firestore'
import { getDownloadURL, ref } from 'firebase/storage'
import { useEffect, useMemo, useState } from 'react'
import { bizCollection } from '../lib/business'
import { storage } from '../lib/firebase'
import type { Receipt } from '../types'
import { useLiveQuery, withId } from './useLive'

export function useReceipts() {
  const { items, loading } = useLiveQuery(
    'receipts',
    () => query(bizCollection('receipts'), orderBy('date', 'desc')),
    withId<Receipt>,
  )
  return { receipts: items, loading }
}

// Receipts with at least one line tagged to this job
export function useJobReceipts(jobId: string) {
  const { items, loading } = useLiveQuery(
    `receipts:${jobId}`,
    () => query(bizCollection('receipts'), where('jobIds', 'array-contains', jobId), orderBy('date', 'desc')),
    withId<Receipt>,
  )
  return { receipts: items, loading }
}

// Receipts the employee paid for themselves, newest first. Sorted here rather than in the query,
// so it needs no extra index.
export function useEmployeeReimbursements(employeeId: string | undefined) {
  const { items, loading } = useLiveQuery(
    employeeId ? `reimbursements:${employeeId}` : null,
    () => query(bizCollection('receipts'), where('paidBy', '==', employeeId!)),
    withId<Receipt>,
  )
  const reimbursements = useMemo(() => [...items].sort((a, b) => b.date.localeCompare(a.date)), [items])
  return { reimbursements, loading }
}

// Download URL for a receipt photo; null while loading or if it can't be fetched
export function useReceiptPhoto(path: string | undefined) {
  const [state, setState] = useState<{ path: string; url: string | null } | null>(null)

  useEffect(() => {
    if (!path) return
    let current = true
    getDownloadURL(ref(storage, path)).then(
      url => { if (current) setState({ path, url }) },
      error => {
        console.error('[receipts] photo not loaded', error)
        if (current) setState({ path, url: null })
      },
    )
    return () => { current = false }
  }, [path])

  return state && state.path === path ? state.url : null
}
