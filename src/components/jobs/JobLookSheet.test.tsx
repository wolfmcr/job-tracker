import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { JobLookSheet } from './JobLookSheet'

function open(icon: string | null = null) {
  const props = { onClose: vi.fn(), onColorChange: vi.fn(), onIconChange: vi.fn() }
  render(<JobLookSheet open name="Alder St" color="#ff0000" icon={icon} {...props} />)
  return props
}

describe('JobLookSheet', () => {
  it('offers the first letter, then the hand-picked icons in groups', () => {
    open()
    expect(screen.getByRole('button', { name: 'Letter' })).toHaveAttribute('aria-pressed', 'true')
    for (const group of ['Buildings', 'Tools', 'Painting & cleaning', 'Electrical', 'Plumbing & bathrooms', 'Outdoors', 'Animals']) {
      expect(screen.getByRole('region', { name: group })).toBeInTheDocument()
    }
    expect(within(screen.getByRole('region', { name: 'Painting & cleaning' })).getByRole('button', { name: 'paint roller' })).toBeInTheDocument()
  })

  it('picking an icon, or the letter, says so', async () => {
    const user = userEvent.setup()
    const { onIconChange } = open('house')
    expect(screen.getByRole('button', { name: 'house' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'paint roller' }))
    expect(onIconChange).toHaveBeenLastCalledWith('paint-roller')
    await user.click(screen.getByRole('button', { name: 'Letter' }))
    expect(onIconChange).toHaveBeenLastCalledWith(null)
  })

  it('searches the whole set, and goes back to the groups when the search is cleared', async () => {
    const user = userEvent.setup()
    const { onIconChange } = open()
    const search = screen.getByRole('searchbox', { name: 'Search all icons' })
    await user.type(search, 'anchor')
    const results = screen.getByRole('region', { name: 'Search results' })
    await user.click(await within(results).findByRole('button', { name: 'anchor' }, { timeout: 10_000 }))
    expect(onIconChange).toHaveBeenLastCalledWith('anchor')
    expect(screen.queryByRole('region', { name: 'Tools' })).not.toBeInTheDocument()
    await user.clear(search)
    expect(screen.getByRole('region', { name: 'Tools' })).toBeInTheDocument()
  })

  it('shows every icon in the set on request', async () => {
    const user = userEvent.setup()
    const { onIconChange } = open()
    const all = screen.getByRole('region', { name: 'All icons' })
    expect(within(all).queryByRole('button', { name: 'anchor' })).not.toBeInTheDocument()
    await user.click(within(all).getByRole('button', { name: 'Show all icons' }))
    // They're drawn a batch at a time; the last one is near the end of the alphabet. Found by title
    // rather than role, since role lookups over ~1,900 buttons are slow in the test browser.
    await user.click(await within(all).findByTitle('zap off', {}, { timeout: 20_000 }))
    expect(onIconChange).toHaveBeenLastCalledWith('zap-off')
    expect(all.querySelectorAll('button').length).toBeGreaterThan(1500)
  }, 40_000)

  it('says when nothing matches', async () => {
    const user = userEvent.setup()
    open()
    await user.type(screen.getByRole('searchbox', { name: 'Search all icons' }), 'zzqqx')
    expect(await screen.findByText('No icons match “zzqqx”.', {}, { timeout: 10_000 })).toBeInTheDocument()
  })

  it('changes the colour, and closes with Done', async () => {
    const user = userEvent.setup()
    const { onColorChange, onClose } = open()
    fireEvent.change(screen.getByLabelText('Colour'), { target: { value: '#00ff00' } })
    expect(onColorChange).toHaveBeenCalledWith('#00ff00')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalled()
  })
})
