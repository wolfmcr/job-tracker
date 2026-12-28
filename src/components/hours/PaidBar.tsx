const PAID_COLOR = '#16a34a'
const OWED_COLOR = '#93c5fd'

interface Props {
  // What's been earned (hours worked, or a job's labour cost) and how much of it has been paid
  total: number
  paid: number
  format: (value: number) => string
  // Names the total for screen readers: "worked", "labour"
  totalLabel: string
}

// The total, split into the part that's been paid and the part still owed. Paid ahead fills the bar.
export function PaidBar({ total, paid, format, totalLabel }: Props) {
  const owed = Math.max(0, Math.round((total - paid) * 100) / 100)
  const paidPercent = total > 0 ? (Math.min(paid, total) / total) * 100 : 100

  return (
    <div className="mt-3">
      <div
        className="flex h-3 gap-0.5 rounded-full overflow-hidden bg-gray-200"
        role="img"
        aria-label={`${format(paid)} paid of ${format(total)} ${totalLabel}`}
      >
        {paid > 0 && <div style={{ width: `${paidPercent}%`, backgroundColor: PAID_COLOR }} />}
        {owed > 0 && <div className="flex-1" style={{ backgroundColor: OWED_COLOR }} />}
      </div>
      <div className="flex justify-between mt-2 text-sm">
        <span className="flex items-center gap-1.5 text-gray-500">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: PAID_COLOR }} />
          Paid <span className="text-gray-800 font-semibold">{format(paid)}</span>
        </span>
        {owed > 0 && (
          <span className="flex items-center gap-1.5 text-gray-500">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: OWED_COLOR }} />
            Owed <span className="text-gray-800 font-semibold">{format(owed)}</span>
          </span>
        )}
      </div>
    </div>
  )
}
