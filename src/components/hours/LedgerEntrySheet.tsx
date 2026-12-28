import { useState } from 'react'
import { useOnOpen } from '../../hooks/useOnOpen'
import { formatMoney, todayISO } from '../../lib/format'
import { rowsFromSplit, splitFromRows, unassigned, type JobSplit, type JobSplitRow } from '../../lib/jobSplit'
import { BottomSheet } from '../ui/BottomSheet'
import { DeleteButton } from '../ui/DeleteButton'
import { Field } from '../ui/Field'
import { SubmitButton } from '../ui/SubmitButton'
import { JobSplitField, type JobOption } from './JobSplitField'

interface Props {
  open: boolean
  onClose: () => void
  kind: 'hours' | 'payment'
  // Present when editing an existing entry. split: its hours or dollars given to each job.
  initial?: { date: string; value: number; note: string; rate?: number; split?: JobSplit }
  // Present when logging a timed session: fills in the form, but it's still a new entry
  prefill?: { date: string; value: number; detail?: string }
  // The jobs its hours or amount can be given to (archived ones only show if already given some)
  jobs?: JobOption[]
  // split: hours given to each job for hours, dollars for a payment
  onSave: (date: string, value: number, note: string, split: JobSplit) => void
  onDelete?: () => void
  onDiscard?: () => void
}

const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500'

export function LedgerEntrySheet({ open, onClose, kind, initial, prefill, jobs = [], onSave, onDelete, onDiscard }: Props) {
  const [date, setDate] = useState(todayISO())
  const [value, setValue] = useState('')
  const [note, setNote] = useState('')
  const [jobRows, setJobRows] = useState<JobSplitRow[]>([])

  useOnOpen(open, () => {
    const filled = initial ?? prefill
    setDate(filled?.date ?? todayISO())
    setValue(filled ? String(filled.value) : '')
    setNote(initial?.note ?? '')
    setJobRows(rowsFromSplit(initial?.split))
  })

  const parsed = Number(value)
  const valueValid = value.trim() !== '' && Number.isFinite(parsed) && parsed > 0
  const isHours = kind === 'hours'
  const split = splitFromRows(jobRows)
  // A line left completely blank is ignored; otherwise it needs both a job and something given
  const incompleteRow = jobRows.some(row => {
    if (row.jobId === '' && row.value === '') return false
    const given = Number(row.value)
    return row.jobId === '' || !Number.isFinite(given) || given <= 0
  })
  const overAssigned = valueValid && unassigned(parsed, split) < 0
  const valid = valueValid && !!date && !incompleteRow && !overAssigned
  const title = initial
    ? (isHours ? 'Edit Hours' : 'Edit Payment')
    : (isHours ? 'Log Hours' : 'Add Payment')

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!valid) return
    onSave(date, parsed, note.trim(), split)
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
        {jobs.length > 0 && (
          <>
            <JobSplitField rows={jobRows} onChange={setJobRows} jobs={jobs} unit={isHours ? 'hours' : 'money'} whole={valueValid ? parsed : null} />
            {incompleteRow && (
              <p className="text-sm text-red-600 -mt-2">Pick a job and {isHours ? 'hours' : 'an amount'} for each line, or remove it</p>
            )}
          </>
        )}
        <SubmitButton label={initial ? 'Save' : (isHours ? 'Log Hours' : 'Add Payment')} disabled={!valid} />
        {onDelete && <DeleteButton onDelete={handleDelete} />}
        {onDiscard && <DeleteButton label="Discard session" onDelete={handleDiscard} />}
      </form>
    </BottomSheet>
  )
}
