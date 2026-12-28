import type { IconNode } from 'lucide-react'

// Letters and digits drawn as Lucide icons are: lines on a 24×24 grid, drawn with Lucide's own Icon
// so they get its stroke width, round caps and joins, and no fill. Capitals fill the 16-unit-tall
// box (y 4 to 20) Lucide's icons mostly sit in, so a letter looks like one of the set.
const GLYPHS: Record<string, string[]> = {
  A: ['M6 20 12 4l6 16', 'M8.25 14h7.5'],
  B: ['M7 4v16', 'M7 4h5.5a4 4 0 0 1 0 8H7', 'M7 12h6.5a4 4 0 0 1 0 8H7'],
  C: ['M18 6.8A7 8 0 1 0 18 17.2'],
  D: ['M7 4h4a7 8 0 0 1 0 16H7Z'],
  E: ['M17 4H7v16h10', 'M7 12h8'],
  F: ['M17 4H7v16', 'M7 12h8'],
  G: ['M18 6.8A7 8 0 1 0 19.68 12H13'],
  H: ['M7 4v16', 'M17 4v16', 'M7 12h10'],
  I: ['M12 4v16', 'M9 4h6', 'M9 20h6'],
  J: ['M16 4v11a5 5 0 0 1-10 0'],
  K: ['M7 4v16', 'M17 4 7 13.5', 'M10.5 10.2 17 20'],
  L: ['M7 4v16h10'],
  M: ['M5 20V4l7 10 7-10v16'],
  N: ['M7 20V4l10 16V4'],
  O: ['M12 4a7 8 0 1 0 0 16 7 8 0 1 0 0-16'],
  P: ['M7 20V4h5.5a4.5 4.5 0 0 1 0 9H7'],
  Q: ['M12 4a7 8 0 1 0 0 16 7 8 0 1 0 0-16', 'M14 16l4.5 4.5'],
  R: ['M7 20V4h5.5a4.5 4.5 0 0 1 0 9H7', 'M12 13l5 7'],
  S: ['M17 6.6C16.1 5 14.3 4 12 4 9.2 4 7 5.6 7 8c0 5.4 10 2.6 10 8 0 2.4-2.2 4-5 4-2.4 0-4.2-1-5-2.6'],
  T: ['M6 4h12', 'M12 4v16'],
  U: ['M7 4v10a5 6 0 0 0 10 0V4'],
  V: ['M6 4l6 16 6-16'],
  W: ['M4 4l4 16 4-11 4 11 4-16'],
  X: ['M6 4l12 16', 'M18 4 6 20'],
  Y: ['M6 4l6 8 6-8', 'M12 12v8'],
  Z: ['M6 4h12L6 20h12'],
  0: ['M12 4a6 8 0 1 0 0 16 6 8 0 1 0 0-16'],
  1: ['M8 7.5 12 4v16', 'M8.5 20h7'],
  2: ['M7 8a5 4 0 0 1 10 0c0 4-10 6-10 12h10'],
  3: ['M7 6.5C8 5 9.8 4 12 4a4.5 4 0 0 1 0 8 4.5 4 0 0 1 0 8c-2.2 0-4-1-5-2.5', 'M10 12h2'],
  4: ['M15 20V4L6 15h12'],
  5: ['M17 4H8l-1 7c1.2-.8 2.8-1.2 4.5-1.2 3.2 0 5.5 2.2 5.5 5.1S14.7 20 11.5 20c-2 0-3.6-.8-4.5-2'],
  6: ['M12 10a5 5 0 1 0 0 10 5 5 0 1 0 0-10', 'M7 15c0-7 2-11 5-11 1.7 0 3 .6 4 1.6'],
  7: ['M6 4h12l-7 16'],
  8: ['M12 12a4.5 4 0 1 1 0-8 4.5 4 0 0 1 0 8Z', 'M12 12a5 4 0 1 0 0 8 5 4 0 0 0 0-8Z'],
  9: ['M12 4a5 5 0 1 0 0 10 5 5 0 1 0 0-10', 'M17 9c0 7-2 11-5 11-1.7 0-3-.6-4-1.6'],
}

export const GLYPH_CHARACTERS = Object.keys(GLYPHS)

export const LETTER_GLYPHS: Record<string, IconNode> = Object.fromEntries(
  Object.entries(GLYPHS).map(([character, paths]) => [
    character,
    paths.map((d, i) => ['path', { d, key: `${character}${i}` }] as IconNode[number]),
  ]),
)

// The job name's first letter or digit, with accents dropped ("Élan" → E); null if it has neither
export function firstCharacter(name: string): string | null {
  const first = name.normalize('NFD').match(/[\p{L}\p{N}]/u)?.[0].toUpperCase()
  return first && first in GLYPHS ? first : null
}
