import { describe, expect, it } from 'vitest'
import { ICONS } from '../lib/allIcons'
import { iconLabel, JOB_ICON_GROUPS, JOB_ICONS } from './jobIcons'

const pascal = (name: string) => name.split('-').map(part => part[0].toUpperCase() + part.slice(1)).join('')

describe('hand-picked job icons', () => {
  it('are all real Lucide icons, under their own names rather than another name for one', () => {
    for (const name of Object.keys(JOB_ICONS)) expect(ICONS.has(name), name).toBe(true)
  })

  it('each name draws that icon', () => {
    for (const [name, Icon] of Object.entries(JOB_ICONS)) expect(Icon.displayName).toBe(pascal(name))
  })

  it('aren’t offered twice', () => {
    const names = JOB_ICON_GROUPS.flatMap(group => group.icons.map(([name]) => name))
    expect(new Set(names).size).toBe(names.length)
  })

  it('are labelled in plain words', () => {
    expect(iconLabel('paint-roller')).toBe('paint roller')
  })
})
