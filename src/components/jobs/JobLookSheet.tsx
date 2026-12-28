import { Icon, SearchIcon } from 'lucide-react'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { JOB_ICON_GROUPS, iconLabel } from '../../constants/jobIcons'
import { searchIcons, useIconPack, type IconData } from '../../lib/iconPack'
import { BottomSheet } from '../ui/BottomSheet'
import { JobGlyph, JobIcon } from '../ui/JobIcon'

interface Props {
  open: boolean
  onClose: () => void
  name: string
  color: string
  // Lucide icon name, or null for the job's first letter
  icon: string | null
  onColorChange: (color: string) => void
  onIconChange: (icon: string | null) => void
}

// Choosing a job's colour and icon, over the job's form. The choice is saved with the form.
export function JobLookSheet({ open, ...props }: Props) {
  if (!open) return null
  // Over the job's form rather than inside it, so it isn't laid out within that sheet
  return createPortal(<OpenLookSheet {...props} />, document.body)
}

function OpenLookSheet({ onClose, name, color, icon, onColorChange, onIconChange }: Omit<Props, 'open'>) {
  const [search, setSearch] = useState('')
  const [showAll, setShowAll] = useState(false)
  const colorRef = useRef<HTMLInputElement>(null)
  const searching = search.trim() !== ''
  const pack = useIconPack(searching || showAll)
  const results = searching && pack ? searchIcons(pack, search) : []

  function tile(value: string | null, label: string, glyph: React.ReactNode) {
    return (
      <Tile key={value ?? 'letter'} value={value} label={label} selected={icon === value} color={color} onPick={onIconChange}>
        {glyph}
      </Tile>
    )
  }

  const letterTile = tile(null, 'Letter', <JobGlyph job={{ name: name || '?' }} size={24} />)

  return (
    <BottomSheet open stacked onClose={onClose} title="Colour & icon" footer={
      <button type="button" onClick={onClose} className="w-full py-3 rounded-xl text-white font-semibold" style={{ backgroundColor: color }}>
        Done
      </button>
    }>
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <JobIcon job={{ name: name || '?', color, icon: icon ?? undefined }} size="xl" />
          <button
            type="button"
            onClick={() => colorRef.current?.click()}
            className="px-4 py-2.5 rounded-xl border border-gray-300 text-sm font-medium text-gray-700"
          >
            Change colour
          </button>
          <input
            ref={colorRef}
            type="color"
            value={color}
            onChange={e => onColorChange(e.target.value)}
            aria-label="Colour"
            className="sr-only"
          />
        </div>

        <label className="relative block">
          <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search all icons"
            aria-label="Search all icons"
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </label>

        {searching ? (
          <section aria-label="Search results">
            {!pack && <p className="text-sm text-gray-500">Loading icons…</p>}
            {pack && results.length === 0 && <p className="text-sm text-gray-500">No icons match “{search.trim()}”.</p>}
            <div className="grid grid-cols-7 gap-2">
              {results.map((result: IconData) =>
                tile(result.name, iconLabel(result.name), <Icon iconNode={result.node} size={24} aria-hidden />))}
            </div>
          </section>
        ) : (
          <>
            <section aria-label="No icon">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">First letter</h3>
              <div className="grid grid-cols-7 gap-2">{letterTile}</div>
            </section>
            {JOB_ICON_GROUPS.map(group => (
              <section key={group.title} aria-label={group.title}>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">{group.title}</h3>
                <div className="grid grid-cols-7 gap-2">
                  {group.icons.map(([value, Glyph]) => tile(value, iconLabel(value), <Glyph size={24} aria-hidden />))}
                </div>
              </section>
            ))}
            <section aria-label="All icons">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
                All icons{showAll && pack ? ` · ${pack.size.toLocaleString()}` : ''}
              </h3>
              {!showAll ? (
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="w-full py-3 rounded-xl border border-gray-300 text-sm font-medium text-gray-700 active:bg-gray-50"
                >
                  Show all icons
                </button>
              ) : !pack ? (
                <p className="text-sm text-gray-500">Loading icons…</p>
              ) : (
                <AllIcons pack={pack} selected={icon} color={color} onPick={onIconChange} />
              )}
            </section>
          </>
        )}
      </div>
    </BottomSheet>
  )
}

function Tile({ value, label, selected, color, onPick, children }: {
  value: string | null
  label: string
  selected: boolean
  color: string
  onPick: (icon: string | null) => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(value)}
      aria-label={label}
      aria-pressed={selected}
      title={label}
      className="w-full aspect-square rounded-xl flex items-center justify-center border-2 transition-colors"
      style={selected
        ? { borderColor: color, backgroundColor: `${color}22`, color }
        : { borderColor: 'transparent', backgroundColor: '#f3f4f6', color }}
    >
      {children}
    </button>
  )
}

// A whole number of rows, so batches line up as one grid
const BATCH = 210

interface AllIconsProps {
  pack: Map<string, IconData>
  selected: string | null
  color: string
  onPick: (icon: string | null) => void
}

// Every icon in the set, A to Z. Drawn a batch at a time so the first rows show straight away, and
// each batch only redraws when its own icons change (picking one redraws just that batch).
function AllIcons({ pack, selected, color, onPick }: AllIconsProps) {
  const batches = useMemo(() => {
    const sorted = [...pack.values()].sort((a, b) => a.name.localeCompare(b.name))
    return Array.from({ length: Math.ceil(sorted.length / BATCH) }, (_, i) => sorted.slice(i * BATCH, (i + 1) * BATCH))
  }, [pack])
  const [drawn, setDrawn] = useState(1)
  useEffect(() => {
    if (drawn >= batches.length) return
    const next = setTimeout(() => setDrawn(count => count + 1), 0)
    return () => clearTimeout(next)
  }, [drawn, batches.length])

  return (
    <div className="flex flex-col gap-2">
      {batches.slice(0, drawn).map((icons, i) => (
        <IconBatch
          key={i}
          icons={icons}
          selected={icons.some(item => item.name === selected) ? selected : null}
          color={color}
          onPick={onPick}
        />
      ))}
    </div>
  )
}

const IconBatch = memo(function IconBatch({ icons, selected, color, onPick }: Omit<AllIconsProps, 'pack'> & { icons: IconData[] }) {
  return (
    // Batches off screen aren't laid out or drawn until scrolled to
    <div className="grid grid-cols-7 gap-2" style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 1600px' }}>
      {icons.map(item => (
        <Tile key={item.name} value={item.name} label={iconLabel(item.name)} selected={selected === item.name} color={color} onPick={onPick}>
          <Icon iconNode={item.node} size={24} aria-hidden />
        </Tile>
      ))}
    </div>
  )
})
