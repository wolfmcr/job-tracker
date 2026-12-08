import type { TimeEntry } from '../types'

// Hours are added up in hundredths, so 2.1 + 5.9 is exactly 8 and never "0.00 hrs unassigned"
const hundredths = (hours: number) => Math.round(hours * 100)
const cents = (dollars: number) => Math.round(dollars * 100)

export function assignedHours(jobHours: Record<string, number> | undefined) {
  return Object.values(jobHours ?? {}).reduce((sum, hours) => sum + hundredths(hours), 0) / 100
}

// Negative when more is assigned than was worked (the form stops that from being saved)
export function unassignedHours(entry: Pick<TimeEntry, 'hours' | 'jobHours'>) {
  return (hundredths(entry.hours) - hundredths(assignedHours(entry.jobHours))) / 100
}

export interface JobHoursRow {
  jobId: string
  hours: string // as typed
}

// The form's rows as saved: rows without a job or with no hours are dropped, and a job picked
// twice gets the hours of both
export function jobHoursFromRows(rows: JobHoursRow[]): Record<string, number> {
  const jobHours: Record<string, number> = {}
  for (const { jobId, hours } of rows) {
    const value = Number(hours)
    if (!jobId || !Number.isFinite(value) || value <= 0) continue
    jobHours[jobId] = (hundredths(jobHours[jobId] ?? 0) + hundredths(value)) / 100
  }
  return jobHours
}

export function rowsFromJobHours(jobHours: Record<string, number> | undefined): JobHoursRow[] {
  return Object.entries(jobHours ?? {}).map(([jobId, hours]) => ({ jobId, hours: String(hours) }))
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
      return { entry, hours, cost: cents(hours * entry.rate) / 100 }
    })
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date))
  return {
    entries,
    hours: entries.reduce((sum, e) => sum + hundredths(e.hours), 0) / 100,
    cost: entries.reduce((sum, e) => sum + cents(e.cost), 0) / 100,
  }
}
