import { Icon } from 'lucide-react'
import { DEFAULT_JOB_COLOR } from '../../constants/colors'
import { JOB_ICONS, NO_LETTER_ICON } from '../../constants/jobIcons'
import { firstCharacter, LETTER_GLYPHS } from '../../constants/letterGlyphs'
import { useIconPack } from '../../lib/iconPack'

export interface JobLook {
  name: string
  color?: string
  icon?: string
}

export type JobIconSize = 'xl' | 'lg' | 'md' | 'sm'

// Circle and glyph sizes in px. Lines get a little heavier as the glyph shrinks, so the smallest
// stay readable. Circle minus glyph is always even, so the glyph sits a whole pixel in from each
// side; a half-pixel gap gets rounded one way on phones and the glyph looks off-centre.
const SIZES: Record<JobIconSize, { circle: number; glyph: number; stroke: number }> = {
  xl: { circle: 48, glyph: 28, stroke: 2 },
  lg: { circle: 40, glyph: 24, stroke: 2 },
  md: { circle: 24, glyph: 14, stroke: 2.25 },
  sm: { circle: 16, glyph: 10, stroke: 2.5 },
}

// The job's icon on its own: its chosen Lucide icon, or else its first letter drawn the same way.
// An icon from the full set (found by searching) shows the letter until the set has downloaded.
export function JobGlyph({ job, size, strokeWidth = 2, color = 'currentColor' }: {
  job: Pick<JobLook, 'name' | 'icon'>
  size: number
  strokeWidth?: number
  color?: string
}) {
  const handPicked = job.icon ? JOB_ICONS[job.icon] : undefined
  const pack = useIconPack(Boolean(job.icon) && !handPicked)
  const props = { size, strokeWidth, color, 'aria-hidden': true as const }

  if (handPicked) {
    const Picked = handPicked
    return <Picked {...props} />
  }
  const found = job.icon ? pack?.get(job.icon) : undefined
  if (found) return <Icon iconNode={found.node} {...props} />
  const character = firstCharacter(job.name)
  if (character) return <Icon iconNode={LETTER_GLYPHS[character]} {...props} data-letter={character} />
  return <NO_LETTER_ICON {...props} />
}

interface Props {
  job: JobLook
  size?: JobIconSize
  // Names the icon for screen readers where the job's name isn't written next to it
  label?: string
  // White circle with the glyph in the job's colour, for use on a background of the job's colour
  inverted?: boolean
  className?: string
}

// A job's colour and icon: a circle of its colour with its icon in white
export function JobIcon({ job, size = 'sm', label, inverted = false, className = '' }: Props) {
  const color = job.color || DEFAULT_JOB_COLOR
  const { circle, glyph, stroke } = SIZES[size]
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full shrink-0 ${className}`}
      style={{ width: circle, height: circle, backgroundColor: inverted ? '#fff' : color }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <JobGlyph job={job} size={glyph} strokeWidth={stroke} color={inverted ? color : '#fff'} />
    </span>
  )
}
