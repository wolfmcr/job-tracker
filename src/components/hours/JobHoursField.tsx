import { PlusIcon, XIcon } from 'lucide-react'
import { DEFAULT_JOB_COLOR } from '../../constants/colors'
import { formatHours } from '../../lib/format'
import { jobHoursFromRows, unassignedHours, type JobHoursRow } from '../../lib/jobHours'
import type { Job } from '../../types'
import { FieldLabel } from '../ui/Field'

export type JobOption = Pick<Job, 'id' | 'name' | 'color' | 'isArchived'>

interface Props {
  rows: JobHoursRow[]
  onChange: (rows: JobHoursRow[]) => void
  jobs: JobOption[]
  // The entry's hours, or null while what's typed isn't a number yet
  hoursWorked: number | null
}

const inputClass = 'px-3 py-3 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500'

// Splits an entry's hours across jobs. Hours not given to a job stay unassigned, and can be given
// out later by editing the entry.
export function JobHoursField({ rows, onChange, jobs, hoursWorked }: Props) {
  const unassigned = hoursWorked === null ? null : unassignedHours({ hours: hoursWorked, jobHours: jobHoursFromRows(rows) })

  function update(index: number, change: Partial<JobHoursRow>) {
    onChange(rows.map((row, i) => (i === index ? { ...row, ...change } : row)))
  }

  function add() {
    // A new row starts with whatever's left, so a day at one job is: Add job, pick it, done
    const left = unassigned !== null && unassigned > 0 ? String(unassigned) : ''
    onChange([...rows, { jobId: '', hours: left }])
  }

  return (
    <div className="flex flex-col gap-2">
      <FieldLabel>Jobs</FieldLabel>
      {rows.map((row, i) => {
        const job = jobs.find(j => j.id === row.jobId)
        // Archived jobs can't be picked, but one an entry already has stays shown
        const options = jobs.filter(j => !j.isArchived || j.id === row.jobId)
        return (
          <div key={i} className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: job ? job.color || DEFAULT_JOB_COLOR : '#e5e7eb' }} />
            <select
              aria-label={`Job ${i + 1}`}
              value={row.jobId}
              onChange={e => update(i, { jobId: e.target.value })}
              className={`${inputClass} flex-1 min-w-0 bg-white`}
            >
              <option value="">Pick a job</option>
              {options.map(j => <option key={j.id} value={j.id}>{j.name}</option>)}
            </select>
            <input
              type="text"
              inputMode="decimal"
              aria-label={`Hours for job ${i + 1}`}
              placeholder="hrs"
              value={row.hours}
              onChange={e => update(i, { hours: e.target.value.replace(/[^\d.]/g, '') })}
              className={`${inputClass} w-20 shrink-0`}
            />
            <button
              type="button"
              aria-label={`Remove job ${i + 1}`}
              onClick={() => onChange(rows.filter((_, j) => j !== i))}
              className="p-2 -mr-2 text-gray-400 active:text-gray-600 shrink-0"
            >
              <XIcon size={18} />
            </button>
          </div>
        )
      })}
      <button
        type="button"
        onClick={add}
        className="self-start flex items-center gap-1.5 py-1 text-sm font-semibold text-blue-600 active:text-blue-800"
      >
        <PlusIcon size={16} />
        Add job
      </button>
      {unassigned !== null && rows.length > 0 && (
        unassigned < 0
          ? <p className="text-sm text-red-600">That’s {formatHours(-unassigned)} more than the hours worked</p>
          : unassigned > 0
            ? <p className="text-sm text-amber-600">{formatHours(unassigned)} not given to a job</p>
            : <p className="text-sm text-gray-500">All hours given to jobs</p>
      )}
    </div>
  )
}
