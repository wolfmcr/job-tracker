import { describe, expect, it } from 'vitest'
import type { TimeEntry } from '../types'
import { assignedHours, jobHoursFromRows, jobLabour, rowsFromJobHours, unassignedHours } from './jobHours'

const entry = (id: string, date: string, hours: number, rate: number, jobHours?: Record<string, number>) =>
  ({ id, date, hours, rate, note: '', jobHours }) as TimeEntry

describe('assigned and unassigned hours', () => {
  it('adds up exactly, without float drift', () => {
    expect(assignedHours({ a: 2.1, b: 5.9 })).toBe(8)
    expect(unassignedHours({ hours: 8, jobHours: { a: 2.1, b: 5.9 } })).toBe(0)
    expect(unassignedHours({ hours: 7.5, jobHours: { a: 0.1, b: 0.2 } })).toBe(7.2)
  })

  it('treats an entry from before jobs could be given hours as all unassigned', () => {
    expect(assignedHours(undefined)).toBe(0)
    expect(unassignedHours({ hours: 8 })).toBe(8)
  })

  it('goes negative when more is assigned than worked', () => {
    expect(unassignedHours({ hours: 4, jobHours: { a: 5 } })).toBe(-1)
  })
})

describe('the form’s rows', () => {
  it('drops rows with no job or no hours, and joins a job picked twice', () => {
    expect(jobHoursFromRows([
      { jobId: 'a', hours: '2.1' },
      { jobId: '', hours: '3' },
      { jobId: 'b', hours: '' },
      { jobId: 'c', hours: '0' },
      { jobId: 'a', hours: '0.9' },
    ])).toEqual({ a: 3 })
  })

  it('round-trips through the saved form', () => {
    expect(jobHoursFromRows(rowsFromJobHours({ a: 5, b: 2.5 }))).toEqual({ a: 5, b: 2.5 })
    expect(rowsFromJobHours(undefined)).toEqual([])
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
