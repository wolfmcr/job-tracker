import type { Payment, TimeEntry } from '../types'

// An entry's hours, or a payment's dollars, given to each job, by job ID. What's left of the
// whole is unassigned.
export type JobSplit = Record<string, number>

// Added up in hundredths, which are cents for dollars, so 2.1 + 5.9 is exactly 8 and never
// "0.00 hrs unassigned"
const hundredths = (value: number) => Math.round(value * 100)

export function assigned(split: JobSplit | undefined) {
  return Object.values(split ?? {}).reduce((sum, value) => sum + hundredths(value), 0) / 100
}

// Negative when more is given to jobs than the whole (the form stops that from being saved)
export function unassigned(whole: number, split: JobSplit | undefined) {
  return (hundredths(whole) - hundredths(assigned(split))) / 100
}

export interface JobSplitRow {
  jobId: string
  value: string // as typed
}

// The form's rows as saved: rows without a job or with nothing given are dropped, and a job
// picked twice gets both rows' worth
export function splitFromRows(rows: JobSplitRow[]): JobSplit {
  const split: JobSplit = {}
  for (const { jobId, value } of rows) {
    const number = Number(value)
    if (!jobId || !Number.isFinite(number) || number <= 0) continue
    split[jobId] = (hundredths(split[jobId] ?? 0) + hundredths(number)) / 100
  }
  return split
}

export function rowsFromSplit(split: JobSplit | undefined): JobSplitRow[] {
  return Object.entries(split ?? {}).map(([jobId, value]) => ({ jobId, value: String(value) }))
}

export interface JobLabourEntry {
  entry: TimeEntry
  hours: number
  cost: number
}

// One job's share of the logged hours, newest first, each costed at the rate it was logged at
export function jobLabour(timeEntries: TimeEntry[], jobId: string) {
  const entries: JobLabourEntry[] = timeEntries
    .filter(entry => (entry.jobHours?.[jobId] ?? 0) > 0)
    .map(entry => {
      const hours = entry.jobHours![jobId]
      return { entry, hours, cost: hundredths(hours * entry.rate) / 100 }
    })
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date))
  return {
    entries,
    hours: entries.reduce((sum, e) => sum + hundredths(e.hours), 0) / 100,
    cost: entries.reduce((sum, e) => sum + hundredths(e.cost), 0) / 100,
  }
}

export interface JobPaymentEntry {
  payment: Payment
  amount: number
}

// One job's share of the payments, newest first
export function jobPayments(payments: Payment[], jobId: string) {
  const entries: JobPaymentEntry[] = payments
    .filter(payment => (payment.jobAmounts?.[jobId] ?? 0) > 0)
    .map(payment => ({ payment, amount: payment.jobAmounts![jobId] }))
    .sort((a, b) => b.payment.date.localeCompare(a.payment.date))
  return { entries, paid: entries.reduce((sum, e) => sum + hundredths(e.amount), 0) / 100 }
}
