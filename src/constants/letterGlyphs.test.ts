import { describe, expect, it } from 'vitest'
import { firstCharacter, GLYPH_CHARACTERS, LETTER_GLYPHS } from './letterGlyphs'

describe('letter glyphs', () => {
  it('has every letter and digit', () => {
    expect([...GLYPH_CHARACTERS].sort().join('')).toBe('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ')
  })

  it('draws them as Lucide icons are drawn: paths whose points stay inside the 24 grid', () => {
    for (const character of GLYPH_CHARACTERS) {
      for (const [tag, attrs] of LETTER_GLYPHS[character]) {
        expect(tag).toBe('path')
        // Absolute moves set the starting points; none is outside the icon's box
        for (const [, x, y] of String(attrs.d).matchAll(/M(-?[\d.]+)[ ,](-?[\d.]+)/g)) {
          expect(Number(x)).toBeGreaterThanOrEqual(2)
          expect(Number(x)).toBeLessThanOrEqual(22)
          expect(Number(y)).toBeGreaterThanOrEqual(2)
          expect(Number(y)).toBeLessThanOrEqual(22)
        }
      }
    }
  })
})

describe('firstCharacter', () => {
  it.each([
    ['Alder St', 'A'],
    ['oak ave', 'O'],
    ['  12 Pine Rd', '1'],
    ['(Smith) kitchen', 'S'],
    ['Élan House', 'E'],
    ['Ångström', 'A'],
  ])('%s → %s', (name, expected) => {
    expect(firstCharacter(name)).toBe(expected)
  })

  it.each([[''], ['#!'], ['Øster'], ['東京']])('“%s” has no letter to show', name => {
    expect(firstCharacter(name)).toBeNull()
  })
})
