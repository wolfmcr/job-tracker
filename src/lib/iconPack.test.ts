import { describe, expect, it } from 'vitest'
import { ICONS } from './allIcons'
import { loadIconPack, MAX_RESULTS, searchIcons } from './iconPack'

const names = (text: string) => searchIcons(ICONS, text).map(icon => icon.name)

describe('the full icon set', () => {
  it('has every Lucide icon, with its drawing', () => {
    expect(ICONS.size).toBeGreaterThan(1500)
    expect(ICONS.get('anchor')?.node.length).toBeGreaterThan(0)
  })

  it('downloads once, however often it’s asked for', async () => {
    const [first, second] = await Promise.all([loadIconPack(), loadIconPack()])
    expect(first).toBe(second)
    expect(first.get('anchor')).toBeDefined()
  })
})

describe('searchIcons', () => {
  it('finds icons whose name holds the word, names starting with it first', () => {
    const found = names('paint')
    expect(found).toEqual(expect.arrayContaining(['paint-roller', 'paintbrush', 'paint-bucket']))
    expect(found.findIndex(name => !name.startsWith('paint'))).not.toBe(0)
  })

  it('puts names starting with the word before names that only contain it', () => {
    const found = names('house')
    expect(found[0]).toBe('house')
    const lastStart = found.findLastIndex(name => name.startsWith('house'))
    const firstOther = found.findIndex(name => !name.startsWith('house'))
    expect(firstOther).toBeGreaterThan(lastStart)
  })

  it('needs every word to match', () => {
    expect(names('paint roller')).toEqual(['paint-roller'])
  })

  it('finds an icon by another name for it', () => {
    expect(names('home')).toContain('house')
  })

  it('finds nothing for nothing, or for nonsense', () => {
    expect(names('  ')).toEqual([])
    expect(names('zzqqx')).toEqual([])
  })

  it('stops at a screenful', () => {
    expect(names('a').length).toBe(MAX_RESULTS)
  })
})
