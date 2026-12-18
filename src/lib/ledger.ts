import type { Payment, Receipt, TimeEntry } from '../types'
import { parseISODate } from './format'

export type Range = 'week' | 'month'

// Money is added up in whole cents: summing dollars as floats drifts (4.35 h × $100 is 434.99999999999994),
// which can turn a settled balance into "Paid ahead $0.00"
const cents = (dollars: number) => Math.round(dollars * 100)

export const PERIOD_COUNT: Record<Range, number> = { week: 26, month: 12 }

export interface Bucket {
  key: string
  label: string
  rangeLabel: string
  hours: number
  earned: number
  reimbursed: number
  paid: number
}

// Start of the period containing `date` (weeks start Monday)
export function periodStart(date: Date, range: Range) {
  if (range === 'month') return new Date(date.getFullYear(), date.getMonth(), 1)
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return start
}

function shiftPeriod(start: Date, range: Range, by: number) {
  return range === 'month'
    ? new Date(start.getFullYear(), start.getMonth() + by, 1)
    : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7 * by)
}

export function buildBuckets(
  timeEntries: TimeEntry[],
  payments: Payment[],
  reimbursements: Receipt[],
  range: Range,
  now = new Date(),
): Bucket[] {
  const current = periodStart(now, range)
  const buckets: Bucket[] = []
  for (let i = PERIOD_COUNT[range] - 1; i >= 0; i--) {
    const start = shiftPeriod(current, range, -i)
    const end = new Date(shiftPeriod(start, range, 1).getTime() - 1)
    buckets.push({
      key: start.toDateString(),
      label: range === 'month'
        ? start.toLocaleDateString(undefined, { month: 'short' })
        : start.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' }),
      rangeLabel: range === 'month'
        ? start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
        : `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
      hours: 0,
      earned: 0,
      reimbursed: 0,
      paid: 0,
    })
  }
  const byKey = new Map(buckets.map(b => [b.key, b]))
  for (const e of timeEntries) {
    const bucket = byKey.get(periodStart(parseISODate(e.date), range).toDateString())
    if (!bucket) continue
    bucket.hours += e.hours
    bucket.earned += cents(e.hours * e.rate)
  }
  for (const r of reimbursements) {
    const bucket = byKey.get(periodStart(parseISODate(r.date), range).toDateString())
    if (bucket) bucket.reimbursed += cents(r.total)
  }
  for (const p of payments) {
    const bucket = byKey.get(periodStart(parseISODate(p.date), range).toDateString())
    if (bucket) bucket.paid += cents(p.amount)
  }
  return buckets.map(b => ({ ...b, earned: b.earned / 100, reimbursed: b.reimbursed / 100, paid: b.paid / 100 }))
}

// Round the axis max up to a 1/2/5 step so gridlines land on clean numbers
export function niceMax(value: number) {
  if (value <= 0) return 100
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 5, 10].find(s => s * magnitude >= value) ?? 10
  return step * magnitude
}

export function compactMoney(amount: number) {
  return amount >= 1000 ? `$${Number((amount / 1000).toFixed(1))}k` : `$${amount}`
}

// All-time totals. owed is wages plus reimbursements, less payments; negative when paid ahead.
// Payments pay back reimbursements first, so owedHours is only the wages still owed, in hours at
// the current rate (negative when paid ahead, and 0 with no rate set).
export function summarizeLedger(timeEntries: TimeEntry[], payments: Payment[], reimbursements: Receipt[], hourlyRate: number) {
  const totalHours = timeEntries.reduce((sum, e) => sum + e.hours, 0)
  const earnedCents = timeEntries.reduce((sum, e) => sum + cents(e.hours * e.rate), 0)
  const reimbursedCents = reimbursements.reduce((sum, r) => sum + cents(r.total), 0)
  const paidCents = payments.reduce((sum, p) => sum + cents(p.amount), 0)
  const paidToWages = paidCents - Math.min(paidCents, Math.max(0, reimbursedCents))
  const owed = (earnedCents + reimbursedCents - paidCents) / 100
  const wagesOwed = (earnedCents - paidToWages) / 100
  const owedHours = hourlyRate > 0 ? wagesOwed / hourlyRate : 0
  return { totalHours, earned: earnedCents / 100, reimbursed: reimbursedCents / 100, paid: paidCents / 100, owed, owedHours }
}

export type LedgerRow =
  | { kind: 'hours'; entry: TimeEntry }
  | { kind: 'payment'; entry: Payment }
  | { kind: 'reimbursement'; entry: Receipt }

// History list: newest date first, then most recently added (pending writes first)
export function ledgerRows(timeEntries: TimeEntry[], payments: Payment[], reimbursements: Receipt[] = []): LedgerRow[] {
  const all: LedgerRow[] = [
    ...timeEntries.map(entry => ({ kind: 'hours' as const, entry })),
    ...payments.map(entry => ({ kind: 'payment' as const, entry })),
    ...reimbursements.map(entry => ({ kind: 'reimbursement' as const, entry })),
  ]
  return all.sort((a, b) =>
    b.entry.date.localeCompare(a.entry.date)
    || (b.entry.createdAt?.toMillis?.() ?? Infinity) - (a.entry.createdAt?.toMillis?.() ?? Infinity),
  )
}
