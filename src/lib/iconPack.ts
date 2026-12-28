import { useEffect, useState } from 'react'
import type { IconData } from './allIcons'

export type { IconData }

export const MAX_RESULTS = 60

let loading: Promise<Map<string, IconData>> | null = null
let loaded: Map<string, IconData> | null = null

// Downloads every Lucide icon the first time it's needed, once
export function loadIconPack(): Promise<Map<string, IconData>> {
  loading ??= import('./allIcons').then(module => (loaded = module.ICONS)).catch((error: unknown) => {
    loading = null // a later try can download it again
    throw error
  })
  return loading
}

// The full set once it's been downloaded, or null; also starts the download when asked to
export function useIconPack(load: boolean) {
  const [pack, setPack] = useState(loaded)
  useEffect(() => {
    if (!load || pack) return
    let current = true
    loadIconPack().then(icons => { if (current) setPack(icons) }, (error: unknown) => console.error('[icons] couldn’t load', error))
    return () => { current = false }
  }, [load, pack])
  return pack
}

// Icons whose name (or another name for them) contains every word typed. Names starting with the
// first word come first, then shorter names, since they're usually the plainer icon.
export function searchIcons(pack: Map<string, IconData>, text: string): IconData[] {
  const words = text.toLowerCase().split(/[\s-]+/).filter(Boolean)
  if (words.length === 0) return []
  const names = (icon: IconData) => [icon.name, ...(icon.aliases ?? [])]
  return [...pack.values()]
    .filter(icon => words.every(word => names(icon).some(name => name.includes(word))))
    .sort((a, b) =>
      Number(!b.name.startsWith(words[0])) - Number(!a.name.startsWith(words[0]))
      || a.name.length - b.name.length
      || a.name.localeCompare(b.name))
    .slice(0, MAX_RESULTS)
}
