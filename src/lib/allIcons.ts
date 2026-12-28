import type { IconNode } from 'lucide-react'

// Every Lucide icon's drawing, for searching when choosing a job's icon. Only ever loaded with
// import() (see iconPack.ts), so it's a separate download the app doesn't wait for.

export interface IconData {
  name: string
  node: IconNode
  aliases?: string[]
}

const modules = import.meta.glob<{ __iconData?: IconData }>('/node_modules/lucide-react/dist/esm/icons/*.mjs', { eager: true })

// Files that are only another name for an icon have no drawing of their own; the icon lists them as aliases
export const ICONS = new Map(
  Object.values(modules)
    .flatMap(module => (module.__iconData ? [module.__iconData] : []))
    .map(icon => [icon.name, icon]),
)
