import { useEmployee, useEmployeeLedger } from '../../hooks/useEmployee'
import { formatDate, formatHours, formatMoney } from '../../lib/format'
import { jobLabour } from '../../lib/jobHours'
import { SectionHeader } from '../ui/SectionHeader'

interface Props {
  jobId: string
  color: string
}

// The employee's hours given to this job, each at the rate it was logged at. Hours are logged and
// given to jobs on the Hours tab.
export function JobLabour({ jobId, color }: Props) {
  const { employee } = useEmployee()
  const { timeEntries } = useEmployeeLedger(employee?.id)
  const { entries, hours, cost } = jobLabour(timeEntries, jobId)

  if (entries.length === 0) return null

  return (
    <div className="mt-4">
      <SectionHeader title="Labour" color={color} action={<span className="text-sm font-semibold text-gray-700">{formatMoney(cost)}</span>} />
      <p className="px-4 pt-3 text-sm text-gray-500">{formatHours(hours)} by {employee?.name}</p>
      <div className="px-4">
        {entries.map(({ entry, hours: entryHours, cost: entryCost }) => (
          <div key={entry.id} className="flex items-center gap-3 py-3 border-b border-gray-100 last:border-b-0">
            <div className="flex-1 min-w-0">
              <p className="text-base text-gray-800">{formatDate(entry.date)}</p>
              {entry.note && <p className="text-sm text-gray-400 truncate">{entry.note}</p>}
            </div>
            <div className="text-right shrink-0">
              <p className="text-base font-semibold text-gray-800 tabular-nums">{formatHours(entryHours)}</p>
              <p className="text-xs text-gray-400 tabular-nums">{formatMoney(entryCost)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
