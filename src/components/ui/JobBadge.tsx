import { JobIcon } from './JobIcon'

interface Props {
  name: string
  color: string
  icon?: string
}

export function JobBadge({ name, color, icon }: Props) {
  return (
    <span
      className="inline-flex items-center gap-1 text-xs font-medium pl-0.5 pr-2 py-0.5 rounded-full mt-1"
      style={{ backgroundColor: `${color}22`, color }}
    >
      <JobIcon job={{ name, color, icon }} size="sm" />
      {name}
    </span>
  )
}
