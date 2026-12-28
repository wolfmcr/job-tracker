import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeJob } from '../../test/fixtures'
import { AddJobSheet } from './AddJobSheet'
import { EditJobSheet } from './EditJobSheet'

const service = vi.hoisted(() => ({ addJob: vi.fn(), updateJob: vi.fn() }))
vi.mock('../../services/jobService', () => service)
vi.mock('../ui/AddressInput', () => ({
  AddressInput: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <input aria-label="Address" value={value} onChange={e => onChange(e.target.value)} />
  ),
}))

beforeEach(() => vi.clearAllMocks())

async function pickIcon(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole('button', { name: 'Colour and icon' }))
  await user.click(screen.getByRole('button', { name }))
  await user.click(screen.getByRole('button', { name: 'Done' }))
}

describe('adding a job', () => {
  it('saves the chosen icon with the job', async () => {
    const user = userEvent.setup()
    render(<AddJobSheet open onClose={() => {}} />)
    await user.type(screen.getByLabelText(/Job name/), 'Alder St')
    await pickIcon(user, 'paint roller')
    await user.click(screen.getByRole('button', { name: 'Add Job' }))
    expect(service.addJob).toHaveBeenCalledWith(expect.objectContaining({ name: 'Alder St', icon: 'paint-roller' }))
  })

  it('saves no icon when the letter is kept', async () => {
    const user = userEvent.setup()
    render(<AddJobSheet open onClose={() => {}} />)
    await user.type(screen.getByLabelText(/Job name/), 'Alder St')
    await user.click(screen.getByRole('button', { name: 'Add Job' }))
    expect(service.addJob.mock.calls[0][0].icon).toBeUndefined()
  })
})

describe('editing a job', () => {
  it('shows the job’s icon, and switching to the letter takes it off', async () => {
    const user = userEvent.setup()
    render(<EditJobSheet job={makeJob({ id: 'j1', name: 'Alder St', icon: 'house' })} open onClose={() => {}} />)
    expect(document.querySelector('.lucide-house')).not.toBeNull()
    await pickIcon(user, 'Letter')
    await user.click(screen.getByRole('button', { name: /Save/ }))
    expect(service.updateJob).toHaveBeenCalledWith('j1', expect.objectContaining({ icon: null }))
  })

  it('keeps the icon when only something else changes', async () => {
    const user = userEvent.setup()
    render(<EditJobSheet job={makeJob({ id: 'j1', name: 'Alder St', icon: 'house' })} open onClose={() => {}} />)
    await user.type(screen.getByLabelText(/Job name/), ' 2')
    await user.click(screen.getByRole('button', { name: /Save/ }))
    expect(service.updateJob).toHaveBeenCalledWith('j1', expect.objectContaining({ name: 'Alder St 2', icon: 'house' }))
  })
})
