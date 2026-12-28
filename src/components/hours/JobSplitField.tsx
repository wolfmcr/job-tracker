import { PlusIcon, XIcon } from 'lucide-react'
import { formatHours, formatMoney } from '../../lib/format'
import { splitFromRows, unassigned as unassignedOf, type JobSplitRow } from '../../lib/jobSplit'
import type { Job } from '../../types'
import { FieldLabel } from '../ui/Field'
import { JobIcon } from '../ui/JobIcon'

export type JobOption = Pick<Job, 'id' | 'name' | 'color' | 'icon' | 'isArchived'>

export type SplitUnit = 'hours' | 'money'

interface Props {
  rows: JobSplitRow[]
  onChange: (rows: JobSplitRow[]) => void
  jobs: JobOption[]
  unit: SplitUnit
  // The entry's hours or the payment's amount, or null while what's typed isn't a number yet
  whole: number | null
}

const inputClass = 'px-3 py-3 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500'

const WORDS: Record<SplitUnit, { placeholder: string; label: string; format: (value: number) => string; whole: string; done: string }> = {
  hours: { placeholder: 'hrs', label: 'Hours', format: formatHours, whole: 'the hours worked', done: 'All hours given to jobs' },
  money: { placeholder: '$', label: 'Amount', format: formatMoney, whole: 'the payment', done: 'All of it given to jobs' },
}

// Splits an entry's hours, or a payment's amount, across jobs. What isn't given to a job stays
// unassigned, and can be given out later by editing.
export function JobSplitField({ rows, onChange, jobs, unit, whole }: Props) {
  const words = WORDS[unit]
  const unassigned = whole === null ? null : unassignedOf(whole, splitFromRows(rows))

  function update(index: number, change: Partial<JobSplitRow>) {
    onChange(rows.map((row, i) => (i === index ? { ...row, ...change } : row)))
  }

  function add() {
    // A new row starts with whatever's left, so all of it to one job is: Add job, pick it, done
    const left = unassigned !== null && unassigned > 0 ? String(unassigned) : ''
    onChange([...rows, { jobId: '', value: left }])
  }

  return (
    <div className="flex flex-col gap-2">
      <FieldLabel>Jobs</FieldLabel>
      {rows.map((row, i) => {
        const job = jobs.find(j => j.id === row.jobId)
        // Archived jobs can't be picked, but one already given some stays shown
        const options = jobs.filter(j => !j.isArchived || j.id === row.jobId)
        return (
          <div key={i} className="flex items-center gap-2">
            {job ? <JobIcon job={job} size="sm" /> : <span className="w-4 h-4 rounded-full shrink-0 bg-gray-200" />}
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
              aria-label={`${words.label} for job ${i + 1}`}
              placeholder={words.placeholder}
              value={row.value}
              onChange={e => update(i, { value: e.target.value.replace(/[^\d.]/g, '') })}
              className={`${inputClass} w-24 shrink-0`}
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
          ? <p className="text-sm text-red-600">That’s {words.format(-unassigned)} more than {words.whole}</p>
          : unassigned > 0
            ? <p className="text-sm text-amber-600">{words.format(unassigned)} not given to a job</p>
            : <p className="text-sm text-gray-500">{words.done}</p>
      )}
    </div>
  )
}
