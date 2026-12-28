import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ICONS } from '../../lib/allIcons'
import { JobIcon } from './JobIcon'

const svg = (container: HTMLElement) => container.querySelector('svg')!
const drawing = (container: HTMLElement) => [...svg(container).querySelectorAll('path')].map(p => p.getAttribute('d'))

describe('JobIcon', () => {
  it('draws a hand-picked icon straight away, white on the job’s colour', () => {
    const { container } = render(<JobIcon job={{ name: 'Alder St', color: '#ff0000', icon: 'paint-roller' }} size="xl" />)
    expect(svg(container)).toHaveClass('lucide-paint-roller')
    expect(svg(container)).toHaveAttribute('stroke', '#fff')
    expect(container.firstElementChild).toHaveStyle({ backgroundColor: '#ff0000', width: '48px' })
  })

  it('draws the first letter when the job has no icon', () => {
    const { container } = render(<JobIcon job={{ name: 'oak ave' }} />)
    expect(svg(container)).toHaveAttribute('data-letter', 'O')
    // The same line style as the icons
    expect(svg(container)).toHaveAttribute('stroke-linecap', 'round')
    expect(svg(container)).toHaveAttribute('fill', 'none')
  })

  it('drops accents from the letter', () => {
    const { container } = render(<JobIcon job={{ name: 'Élan House' }} />)
    expect(svg(container)).toHaveAttribute('data-letter', 'E')
  })

  it('draws a briefcase for a name with no letter or digit', () => {
    const { container } = render(<JobIcon job={{ name: '#!' }} />)
    expect(svg(container)).toHaveClass('lucide-briefcase')
  })

  it('falls back to the letter for an icon Lucide doesn’t have', async () => {
    const { container } = render(<JobIcon job={{ name: 'Pine Rd', icon: 'no-such-icon' }} />)
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(svg(container)).toHaveAttribute('data-letter', 'P')
  })

  it('shows the letter, then an icon from the full set once it has loaded', async () => {
    const { container } = render(<JobIcon job={{ name: 'Harbour', icon: 'anchor' }} />)
    await waitFor(() => expect(svg(container)).not.toHaveAttribute('data-letter'))
    expect(drawing(container)).toEqual(ICONS.get('anchor')!.node.filter(([tag]) => tag === 'path').map(([, attrs]) => attrs.d))
  })

  it('is named for screen readers only where asked', () => {
    const { container, rerender } = render(<JobIcon job={{ name: 'Alder St' }} />)
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    rerender(<JobIcon job={{ name: 'Alder St' }} label="Alder St" />)
    expect(screen.getByRole('img', { name: 'Alder St' })).toBeInTheDocument()
  })

  it('swaps the colours on a background of the job’s colour', () => {
    const { container } = render(<JobIcon job={{ name: 'A', color: '#00ff00' }} inverted />)
    expect(container.firstElementChild).toHaveStyle({ backgroundColor: '#fff' })
    expect(svg(container)).toHaveAttribute('stroke', '#00ff00')
  })
})
