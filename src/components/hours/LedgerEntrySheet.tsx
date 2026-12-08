import { useState } from 'react'
import { useOnOpen } from '../../hooks/useOnOpen'
import { formatMoney, todayISO } from '../../lib/format'
import { jobHoursFromRows, rowsFromJobHours, unassignedHours, type JobHoursRow } from '../../lib/jobHours'
import { BottomSheet } from '../ui/BottomSheet'
import { DeleteButton } from '../ui/DeleteButton'
import { Field } from '../ui/Field'
import { SubmitButton } from '../ui/SubmitButton'
import { JobHoursField, type JobOption } from './JobHoursField'

interface Props {
  open: boolean
  onClose: () => void
  kind: 'hours' | 'payment'
  // Present when editing an existing entry
  initial?: { date: string; value: number; note: string; rate?: number; jobHours?: Record<string, number> }
  // Present when logging a timed session: fills in the form, but it's still a new entry
  prefill?: { date: string; value: number; detail?: string }
  // Hours only: the jobs its hours can be given to (archived ones only show if already given hours)
  jobs?: JobOption[]
  // jobHours is always {} for a payment
  onSave: (date: string, value: number, note: string, jobHours: Record<string, number>) => void
  onDelete?: () => void
  onDiscard?: () => void
}

const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500'

export function LedgerEntrySheet({ open, onClose, kind, initial, prefill, jobs = [], onSave, onDelete, onDiscard }: Props) {
  const [date, setDate] = useState(todayISO())
  const [value, setValue] = useState('')
  const [note, setNote] = useState('')
  const [jobRows, setJobRows] = useState<JobHoursRow[]>([])

  useOnOpen(open, () => {
    const filled = initial ?? prefill
    setDate(filled?.date ?? todayISO())
    setValue(filled ? String(filled.value) : '')
    setNote(initial?.note ?? '')
    setJobRows(rowsFromJobHours(initial?.jobHours))
  })

  const parsed = Number(value)
  const valueValid = value.trim() !== '' && Number.isFinite(parsed) && parsed > 0
  const isHours = kind === 'hours'
  const jobHours = isHours ? jobHoursFromRows(jobRows) : {}
  // A line left completely blank is ignored; otherwise it needs both a job and some hours
  const incompleteRow = isHours && jobRows.some(row => {
    if (row.jobId === '' && row.hours === '') return false
    const hours = Number(row.hours)
    return row.jobId === '' || !Number.isFinite(hours) || hours <= 0
  })
  const overAssigned = isHours && valueValid && unassignedHours({ hours: parsed, jobHours }) < 0
  const valid = valueValid && !!date && !incompleteRow && !overAssigned
  const title = initial
    ? (isHours ? 'Edit Hours' : 'Edit Payment')
    : (isHours ? 'Log Hours' : 'Add Payment')

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!valid) return
    onSave(date, parsed, note.trim(), jobHours)
    onClose()
  }

  function handleDelete() {
    onDelete?.()
    onClose()
  }

  function handleDiscard() {
    onDiscard?.()
    onClose()
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={title}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {prefill?.detail && <p className="text-sm text-gray-500 -mt-2">{prefill.detail}</p>}
        <Field label="Date" required>
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className={inputClass}
            required
          />
        </Field>
        <Field label={isHours ? 'Hours' : 'Amount ($)'} required>
          <input
            type="text"
            inputMode="decimal"
            placeholder={isHours ? 'e.g. 7.5' : 'e.g. 250'}
            value={value}
            onChange={e => setValue(e.target.value.replace(/[^\d.]/g, ''))}
            className={inputClass}
            required
          />
        </Field>
        <Field label="Note">
          <input
            type="text"
            value={note}
            onChange={e => setNote(e.target.value)}
            className={inputClass}
          />
        </Field>
        {isHours && initial?.rate !== undefined && (
          <p className="text-sm text-gray-400 -mt-1">Logged at {formatMoney(initial.rate)}/hr</p>
        )}
        {isHours && jobs.length > 0 && (
          <>
            <JobHoursField rows={jobRows} onChange={setJobRows} jobs={jobs} hoursWorked={valueValid ? parsed : null} />
            {incompleteRow && <p className="text-sm text-red-600 -mt-2">Pick a job and hours for each line, or remove it</p>}
          </>
        )}
        <SubmitButton label={initial ? 'Save' : (isHours ? 'Log Hours' : 'Add Payment')} disabled={!valid} />
        {onDelete && <DeleteButton onDelete={handleDelete} />}
        {onDiscard && <DeleteButton label="Discard session" onDelete={handleDiscard} />}
      </form>
    </BottomSheet>
  )
}
