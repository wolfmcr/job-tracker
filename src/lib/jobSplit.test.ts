import { describe, expect, it } from 'vitest'
import type { Payment, TimeEntry } from '../types'
import { assigned, jobLabour, jobPayments, rowsFromSplit, splitFromRows, unassigned } from './jobSplit'

const entry = (id: string, date: string, hours: number, rate: number, jobHours?: Record<string, number>) =>
  ({ id, date, hours, rate, note: '', jobHours }) as TimeEntry

describe('assigned and unassigned', () => {
  it('adds up exactly, without float drift', () => {
    expect(assigned({ a: 2.1, b: 5.9 })).toBe(8)
    expect(unassigned(8, { a: 2.1, b: 5.9 })).toBe(0)
    expect(unassigned(7.5, { a: 0.1, b: 0.2 })).toBe(7.2)
  })

  it('adds up dollars to the exact cent', () => {
    expect(assigned({ a: 0.1, b: 0.2 })).toBe(0.3)
    expect(unassigned(500, { a: 320.1, b: 179.9 })).toBe(0)
    expect(unassigned(100, { a: 33.33, b: 33.33 })).toBe(33.34)
  })

  it('treats an entry or payment from before jobs could be given anything as all unassigned', () => {
    expect(assigned(undefined)).toBe(0)
    expect(unassigned(8, undefined)).toBe(8)
  })

  it('goes negative when more is assigned than the whole', () => {
    expect(unassigned(4, { a: 5 })).toBe(-1)
  })
})

describe('the form’s rows', () => {
  it('drops rows with no job or nothing given, and joins a job picked twice', () => {
    expect(splitFromRows([
      { jobId: 'a', value: '2.1' },
      { jobId: '', value: '3' },
      { jobId: 'b', value: '' },
      { jobId: 'c', value: '0' },
      { jobId: 'a', value: '0.9' },
    ])).toEqual({ a: 3 })
  })

  it('round-trips through the saved form', () => {
    expect(splitFromRows(rowsFromSplit({ a: 5, b: 2.5 }))).toEqual({ a: 5, b: 2.5 })
    expect(rowsFromSplit(undefined)).toEqual([])
  })
})

describe('jobLabour', () => {
  const entries = [
    entry('e1', '2026-12-01', 8, 30, { alder: 5, oak: 3 }),
    entry('e2', '2026-12-03', 4, 35, { alder: 4 }),
    entry('e3', '2026-12-02', 6, 30),
    entry('e4', '2026-11-28', 3.33, 33.33, { alder: 3.33 }),
  ]

  it('lists the job’s share of each entry, newest first, at the rate it was logged at', () => {
    const { entries: rows } = jobLabour(entries, 'alder')
    expect(rows.map(r => [r.entry.id, r.hours, r.cost])).toEqual([
      ['e2', 4, 140],
      ['e1', 5, 150],
      ['e4', 3.33, 110.99],
    ])
  })

  it('totals hours and cost in whole hundredths and cents', () => {
    expect(jobLabour(entries, 'alder')).toMatchObject({ hours: 12.33, cost: 400.99 })
    expect(jobLabour(entries, 'oak')).toMatchObject({ hours: 3, cost: 90 })
  })

  it('is empty for a job with no hours', () => {
    expect(jobLabour(entries, 'maple')).toEqual({ entries: [], hours: 0, cost: 0 })
  })
})

describe('jobPayments', () => {
  const payment = (id: string, date: string, amount: number, jobAmounts?: Record<string, number>) =>
    ({ id, date, amount, note: '', jobAmounts }) as Payment
  const payments = [
    payment('p1', '2026-12-01', 500, { alder: 300.1, oak: 199.9 }),
    payment('p2', '2026-12-05', 200, { alder: 0.2 }),
    payment('p3', '2026-12-03', 400),
  ]

  it('lists the job’s share of each payment, newest first', () => {
    expect(jobPayments(payments, 'alder').entries.map(e => [e.payment.id, e.amount])).toEqual([
      ['p2', 0.2],
      ['p1', 300.1],
    ])
  })

  it('totals to the exact cent', () => {
    expect(jobPayments(payments, 'alder').paid).toBe(300.3)
    expect(jobPayments(payments, 'oak').paid).toBe(199.9)
  })

  it('is empty for a job with no payments', () => {
    expect(jobPayments(payments, 'maple')).toEqual({ entries: [], paid: 0 })
  })
})
