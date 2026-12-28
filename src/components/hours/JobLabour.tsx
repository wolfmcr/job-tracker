import { BanknoteIcon } from 'lucide-react'
import { useEmployee, useEmployeeLedger } from '../../hooks/useEmployee'
import { formatDate, formatHours, formatMoney } from '../../lib/format'
import { jobLabour, jobPayments, type JobLabourEntry, type JobPaymentEntry } from '../../lib/jobSplit'
import { SectionHeader } from '../ui/SectionHeader'
import { PaidBar } from './PaidBar'

interface Props {
  jobId: string
  color: string
}

type Row = { kind: 'hours'; date: string; item: JobLabourEntry } | { kind: 'payment'; date: string; item: JobPaymentEntry }

const cents = (dollars: number) => Math.round(dollars * 100)

// The employee's hours given to this job, each at the rate it was logged at, and the payments given
// to it. Both are given to jobs on the Hours tab.
export function JobLabour({ jobId, color }: Props) {
  const { employee } = useEmployee()
  const { timeEntries, payments } = useEmployeeLedger(employee?.id)
  const { entries, hours, cost } = jobLabour(timeEntries, jobId)
  const { entries: paidEntries, paid } = jobPayments(payments, jobId)

  if (entries.length === 0 && paidEntries.length === 0) return null

  const rows: Row[] = [
    ...entries.map(item => ({ kind: 'hours' as const, date: item.entry.date, item })),
    ...paidEntries.map(item => ({ kind: 'payment' as const, date: item.payment.date, item })),
  ].sort((a, b) => b.date.localeCompare(a.date))
  // Only payments given to this job count toward it
  const left = (cents(cost) - cents(paid)) / 100

  return (
    <div className="mt-4">
      <SectionHeader title="Labour" color={color} action={<span className="text-sm font-semibold text-gray-700">{formatMoney(cost)}</span>} />
      <div className="mx-4 mt-3 mb-1 px-4 py-4 rounded-2xl bg-gray-50 border border-gray-100">
        <p className="text-xs font-bold uppercase tracking-widest text-gray-400">
          {left > 0 ? 'Owed' : left < 0 ? 'Paid ahead' : 'Paid in full'}
        </p>
        <p className="text-3xl font-bold text-gray-900 mt-1">{formatMoney(left === 0 ? paid : Math.abs(left))}</p>
        <PaidBar total={cost} paid={paid} format={formatMoney} totalLabel="labour" />
        {hours > 0 && <p className="mt-3 text-xs text-gray-400">{formatHours(hours)} by {employee?.name}</p>}
      </div>
      <div className="px-4">
        {rows.map(row => row.kind === 'hours' ? (
          <div key={`hours-${row.item.entry.id}`} className="flex items-center gap-3 py-3 border-b border-gray-100 last:border-b-0">
            <div className="flex-1 min-w-0">
              <p className="text-base text-gray-800">{formatDate(row.item.entry.date)}</p>
              {row.item.entry.note && <p className="text-sm text-gray-400 truncate">{row.item.entry.note}</p>}
            </div>
            <div className="text-right shrink-0">
              <p className="text-base font-semibold text-gray-800 tabular-nums">{formatHours(row.item.hours)}</p>
              <p className="text-xs text-gray-400 tabular-nums">{formatMoney(row.item.cost)}</p>
            </div>
          </div>
        ) : (
          <div key={`payment-${row.item.payment.id}`} className="flex items-center gap-3 py-3 border-b border-gray-100 last:border-b-0">
            <div className="flex-1 min-w-0">
              <p className="text-base text-gray-800">{formatDate(row.item.payment.date)}</p>
              <p className="flex items-center gap-1.5 text-sm text-gray-400 min-w-0">
                <BanknoteIcon size={14} className="text-green-600 shrink-0" aria-hidden />
                <span className="truncate">{row.item.payment.note ? `Payment · ${row.item.payment.note}` : 'Payment'}</span>
              </p>
            </div>
            <p className="text-base font-semibold text-green-600 shrink-0 tabular-nums">−{formatMoney(row.item.amount)}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
