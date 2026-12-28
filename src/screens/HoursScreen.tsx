import { BanknoteIcon, ClockIcon, PencilIcon, ReceiptIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EmployeeForm } from '../components/hours/EmployeeForm'
import { PaidBar } from '../components/hours/PaidBar'
import { LedgerChart } from '../components/hours/LedgerChart'
import { LedgerEntrySheet } from '../components/hours/LedgerEntrySheet'
import { TimerCard } from '../components/hours/TimerCard'
import { ReceiptSheet } from '../components/receipts/ReceiptSheet'
import { BottomSheet } from '../components/ui/BottomSheet'
import { EmptyState } from '../components/ui/EmptyState'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { ScreenHeader } from '../components/ui/ScreenHeader'
import { SectionHeader } from '../components/ui/SectionHeader'
import { useEmployee, useEmployeeLedger } from '../hooks/useEmployee'
import { useArchivedJobs, useJobs } from '../hooks/useJobs'
import { useEmployeeReimbursements } from '../hooks/useReceipts'
import { formatDate, formatHours, formatMoney } from '../lib/format'
import { unassigned as unassignedOf, type JobSplit } from '../lib/jobSplit'
import { ledgerRows, summarizeLedger, type LedgerRow } from '../lib/ledger'
import { elapsedMs, formatElapsed, sessionDate, sessionHours } from '../lib/timer'
import {
  addEmployee,
  addPayment,
  addTimeEntry,
  deletePayment,
  deleteTimeEntry,
  discardTimer,
  logTimerSession,
  pauseTimer,
  resumeTimer,
  setTimerStart,
  startTimer,
  updateEmployee,
  updatePayment,
  updateTimeEntry,
} from '../services/employeeService'
import type { Employee, Receipt } from '../types'
import type { JobOption, SplitUnit } from '../components/hours/JobSplitField'
import { JobIcon } from '../components/ui/JobIcon'

export function HoursScreen() {
  const { employee, loading } = useEmployee()

  if (loading) return <LoadingSpinner />

  return (
    <div className="pb-8">
      <ScreenHeader title="Hours" />
      {employee ? (
        <EmployeeLedger employee={employee} />
      ) : (
        <div className="px-4 pt-2 flex flex-col gap-4">
          <p className="text-sm text-gray-500">Add your employee and their hourly rate to start tracking hours and payments.</p>
          <EmployeeForm submitLabel="Save" onSave={(name, rate) => addEmployee(name, rate)} />
        </div>
      )}
    </div>
  )
}

function EmployeeLedger({ employee }: { employee: Employee }) {
  const { timeEntries, payments } = useEmployeeLedger(employee.id)
  const { reimbursements } = useEmployeeReimbursements(employee.id)
  const { jobs: activeJobs } = useJobs()
  const { jobs: archivedJobs } = useArchivedJobs()
  const jobs = useMemo<JobOption[]>(() => [...activeJobs, ...archivedJobs], [activeJobs, archivedJobs])
  const [editEmployeeOpen, setEditEmployeeOpen] = useState(false)
  const [logHoursOpen, setLogHoursOpen] = useState(false)
  const [addPaymentOpen, setAddPaymentOpen] = useState(false)
  const [editing, setEditing] = useState<Exclude<LedgerRow, { kind: 'reimbursement' }> | null>(null)
  const [addReimbursementOpen, setAddReimbursementOpen] = useState(false)
  const [openReceipt, setOpenReceipt] = useState<Receipt | null>(null)
  // The stopped session waiting to be logged; the timer stays (paused) until it's saved or discarded
  const [stopped, setStopped] = useState<{ date: string; value: number; detail: string } | null>(null)
  const { timer } = employee

  function handleStop() {
    if (!timer) return
    const worked = elapsedMs(timer, Date.now())
    const hours = sessionHours(worked)
    setStopped({ date: sessionDate(timer), value: hours, detail: `Timed ${formatElapsed(worked)}, rounded to ${formatHours(hours)}` })
    pauseTimer(employee.id, timer)
  }

  const { totalHours, earned, reimbursed, paid, owed, owedHours } = summarizeLedger(timeEntries, payments, reimbursements, employee.hourlyRate)
  const rows = useMemo(() => ledgerRows(timeEntries, payments, reimbursements), [timeEntries, payments, reimbursements])

  const editingInitial = useMemo(() => {
    if (!editing) return undefined
    return editing.kind === 'hours'
      ? { date: editing.entry.date, value: editing.entry.hours, note: editing.entry.note, rate: editing.entry.rate, split: editing.entry.jobHours }
      : { date: editing.entry.date, value: editing.entry.amount, note: editing.entry.note, split: editing.entry.jobAmounts }
  }, [editing])

  return (
    <>
      {/* Employee + balance */}
      <div className="mx-4 mt-2 mb-4 rounded-2xl overflow-hidden shadow-sm border border-gray-100">
        <button
          type="button"
          onClick={() => setEditEmployeeOpen(true)}
          className="w-full flex items-center gap-3 px-4 py-3 bg-white text-left active:bg-gray-50"
        >
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-gray-900 truncate">{employee.name}</p>
            <p className="text-sm text-gray-400">{formatMoney(employee.hourlyRate)}/hr</p>
          </div>
          <PencilIcon size={16} className="text-gray-300 shrink-0" />
        </button>
        <div className="px-4 py-4 bg-gray-50 border-t border-gray-100">
          <p className="text-xs font-bold uppercase tracking-widest text-gray-400">
            {owed < 0 ? 'Paid ahead' : 'Owed'}
          </p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{formatMoney(Math.abs(owed))}</p>
          {employee.hourlyRate > 0 && owed < 0 && (
            <p className="text-sm text-gray-500 mt-0.5">≈ {formatHours(-owedHours)} at current rate</p>
          )}
          {employee.hourlyRate > 0 && totalHours > 0 && (
            <PaidBar total={totalHours} paid={totalHours - Math.max(0, Math.min(totalHours, owedHours))} format={formatHours} totalLabel="worked" />
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-gray-400">
            <span>{formatHours(totalHours)} total</span>
            <span>Earned {formatMoney(earned)}</span>
            {reimbursements.length > 0 && <span>Reimbursed {formatMoney(reimbursed)}</span>}
            <span>Paid {formatMoney(paid)}</span>
          </div>
        </div>
      </div>

      <TimerCard
        timer={timer}
        onStart={() => startTimer(employee.id)}
        onPause={() => timer && pauseTimer(employee.id, timer)}
        onResume={() => timer && resumeTimer(employee.id, timer)}
        onStop={handleStop}
        onSetStart={startMs => timer && setTimerStart(employee.id, timer, startMs)}
      />

      <div className="px-4 mb-4 flex flex-wrap gap-3">
        {!timer && (
          <button
            type="button"
            onClick={() => setLogHoursOpen(true)}
            className="flex-1 flex items-center justify-center gap-2 py-3 font-semibold rounded-xl text-base border border-gray-300 text-gray-800 active:bg-gray-50"
          >
            <ClockIcon size={18} />
            Log hours
          </button>
        )}
        <button
          type="button"
          onClick={() => setAddPaymentOpen(true)}
          className="flex-1 flex items-center justify-center gap-2 py-3 font-semibold rounded-xl text-base border border-gray-300 text-gray-800 active:bg-gray-50"
        >
          <BanknoteIcon size={18} />
          Add payment
        </button>
        <button
          type="button"
          onClick={() => setAddReimbursementOpen(true)}
          className="basis-full flex items-center justify-center gap-2 py-3 font-semibold rounded-xl text-base border border-gray-300 text-gray-800 active:bg-gray-50"
        >
          <ReceiptIcon size={18} />
          Add reimbursement
        </button>
      </div>

      {rows.length > 0 && <LedgerChart timeEntries={timeEntries} payments={payments} reimbursements={reimbursements} />}

      <SectionHeader title="History" />
      {rows.length === 0 ? (
        <EmptyState icon={<ClockIcon size={40} />} message="No hours, payments or reimbursements yet." />
      ) : (
        rows.map(row => (
          <button
            type="button"
            key={`${row.kind}-${row.entry.id}`}
            onClick={() => (row.kind === 'reimbursement' ? setOpenReceipt(row.entry) : setEditing(row))}
            className="w-full flex items-center gap-4 px-4 py-4 border-b border-gray-100 text-left active:bg-gray-50"
          >
            <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${ROW_ICON_CLASS[row.kind]}`}>
              {row.kind === 'hours' ? <ClockIcon size={18} /> : row.kind === 'payment' ? <BanknoteIcon size={18} /> : <ReceiptIcon size={18} />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-base text-gray-800">{formatDate(row.entry.date)}</p>
              {row.kind === 'reimbursement' ? (
                <>
                  <p className="text-sm text-gray-400 truncate">Reimbursement · {row.entry.store}</p>
                  <ReceiptJobs receipt={row.entry} jobs={jobs} />
                </>
              ) : (
                row.entry.note && <p className="text-sm text-gray-400 truncate">{row.entry.note}</p>
              )}
              {row.kind === 'hours' && jobs.length > 0 && <JobTags whole={row.entry.hours} split={row.entry.jobHours} unit="hours" jobs={jobs} />}
              {row.kind === 'payment' && jobs.length > 0 && <JobTags whole={row.entry.amount} split={row.entry.jobAmounts} unit="money" jobs={jobs} />}
            </div>
            {row.kind === 'hours' && (
              <div className="text-right shrink-0">
                <p className="text-base font-semibold text-gray-800">{formatHours(row.entry.hours)}</p>
                <p className="text-xs text-gray-400">{formatMoney(row.entry.hours * row.entry.rate)}</p>
              </div>
            )}
            {row.kind === 'payment' && <p className="text-base font-semibold text-green-600 shrink-0">−{formatMoney(row.entry.amount)}</p>}
            {row.kind === 'reimbursement' && (
              <p className="text-base font-semibold text-gray-800 shrink-0 tabular-nums">
                {row.entry.total < 0 ? '−' : '+'}{formatMoney(Math.abs(row.entry.total))}
              </p>
            )}
          </button>
        ))
      )}

      <BottomSheet open={editEmployeeOpen} onClose={() => setEditEmployeeOpen(false)} title="Edit Employee">
        <div className="flex flex-col gap-3">
          <EmployeeForm
            initialName={employee.name}
            initialRate={employee.hourlyRate}
            submitLabel="Save"
            onSave={(name, rate) => {
              updateEmployee(employee.id, name, rate)
              setEditEmployeeOpen(false)
            }}
          />
          <p className="text-xs text-gray-400 text-center">Changing the rate only affects hours logged from now on.</p>
        </div>
      </BottomSheet>

      <LedgerEntrySheet
        open={logHoursOpen}
        onClose={() => setLogHoursOpen(false)}
        kind="hours"
        jobs={jobs}
        onSave={(date, hours, note, jobHours) => addTimeEntry(employee.id, date, hours, employee.hourlyRate, note, jobHours)}
      />
      <LedgerEntrySheet
        open={!!stopped}
        onClose={() => setStopped(null)}
        kind="hours"
        prefill={stopped ?? undefined}
        jobs={jobs}
        onSave={(date, hours, note, jobHours) => logTimerSession(employee.id, date, hours, employee.hourlyRate, note, jobHours)}
        onDiscard={() => discardTimer(employee.id)}
      />
      <LedgerEntrySheet
        open={addPaymentOpen}
        onClose={() => setAddPaymentOpen(false)}
        kind="payment"
        jobs={jobs}
        onSave={(date, amount, note, jobAmounts) => addPayment(employee.id, date, amount, note, jobAmounts)}
      />
      <LedgerEntrySheet
        open={!!editing}
        onClose={() => setEditing(null)}
        kind={editing?.kind ?? 'hours'}
        initial={editingInitial}
        jobs={jobs}
        onSave={(date, value, note, split) => {
          if (!editing) return
          if (editing.kind === 'hours') updateTimeEntry(employee.id, editing.entry.id, date, value, note, split)
          else updatePayment(employee.id, editing.entry.id, date, value, note, split)
        }}
        onDelete={() => {
          if (!editing) return
          if (editing.kind === 'hours') deleteTimeEntry(employee.id, editing.entry.id)
          else deletePayment(employee.id, editing.entry.id)
        }}
      />
      {addReimbursementOpen && <ReceiptSheet paidBy={employee.id} onClose={() => setAddReimbursementOpen(false)} />}
      {openReceipt && <ReceiptSheet receipt={openReceipt} onClose={() => setOpenReceipt(null)} />}
    </>
  )
}

const ROW_ICON_CLASS: Record<LedgerRow['kind'], string> = {
  hours: 'bg-gray-100 text-gray-600',
  payment: 'bg-green-50 text-green-600',
  reimbursement: 'bg-amber-50 text-amber-600',
}

// The jobs a reimbursed receipt's lines went to
function ReceiptJobs({ receipt, jobs }: { receipt: Receipt; jobs: JobOption[] }) {
  if (receipt.jobIds.length === 0) return null
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5 text-sm">
      {receipt.jobIds.map(jobId => {
        const job = jobs.find(j => j.id === jobId)
        return (
          <span key={jobId} className="flex items-center gap-1.5 text-gray-500 min-w-0">
            <JobIcon job={job ?? { name: '?' }} size="sm" />
            <span className="truncate">{job?.name ?? 'Unknown job'}</span>
          </span>
        )
      })}
    </div>
  )
}

// Which jobs an entry's hours or a payment's dollars went to, and how much is still to be given out
function JobTags({ whole, split, unit, jobs }: { whole: number; split: JobSplit | undefined; unit: SplitUnit; jobs: JobOption[] }) {
  const given = Object.entries(split ?? {})
  const unassigned = unassignedOf(whole, split)
  const short = (value: number) => (unit === 'hours' ? `${Number(value.toFixed(2))}h` : formatMoney(value))
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5 text-sm">
      {given.map(([jobId, value]) => {
        const job = jobs.find(j => j.id === jobId)
        return (
          <span key={jobId} className="flex items-center gap-1.5 text-gray-500 min-w-0">
            <JobIcon job={job ?? { name: '?' }} size="sm" />
            <span className="truncate">{job?.name ?? 'Unknown job'}</span>
            <span className="shrink-0 tabular-nums">{short(value)}</span>
          </span>
        )
      })}
      {unassigned > 0 && (
        <span className="text-amber-600">{given.length === 0 ? 'No job yet' : `${short(unassigned)} no job`}</span>
      )}
    </div>
  )
}
