import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeJob } from '../../test/fixtures'
import { LedgerEntrySheet } from './LedgerEntrySheet'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 9, 22, 12))
})
afterEach(() => vi.useRealTimers())

function setup(props: Partial<React.ComponentProps<typeof LedgerEntrySheet>> = {}) {
  const onSave = vi.fn()
  const onClose = vi.fn()
  render(<LedgerEntrySheet open onClose={onClose} kind="hours" onSave={onSave} {...props} />)
  return { onSave, onClose, user: userEvent.setup() }
}

describe('LedgerEntrySheet', () => {
  it('logs hours for today by default', async () => {
    const { onSave, onClose, user } = setup()
    expect(screen.getByRole('heading', { name: 'Log Hours' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Date/)).toHaveValue('2026-10-22')
    await user.type(screen.getByRole('textbox', { name: 'Hours' }), '7.5')
    await user.type(screen.getByRole('textbox', { name: 'Note' }), '  Prep  ')
    await user.click(screen.getByRole('button', { name: 'Log Hours' }))
    expect(onSave).toHaveBeenCalledWith('2026-10-22', 7.5, 'Prep', {})
    expect(onClose).toHaveBeenCalled()
  })

  it('strips anything but digits and dots while typing', async () => {
    const { user } = setup({ kind: 'payment' })
    const amount = screen.getByRole('textbox', { name: 'Amount ($)' })
    await user.type(amount, '$1,250.50')
    expect(amount).toHaveValue('1250.50')
  })

  it.each(['', '0', '.', '1.2.3'])('rejects %j as a value', async (value) => {
    const { onSave, user } = setup()
    if (value) await user.type(screen.getByRole('textbox', { name: 'Hours' }), value)
    const submit = screen.getByRole('button', { name: 'Log Hours' })
    expect(submit).toBeDisabled()
    await user.click(submit)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('edits an existing entry and shows the rate it was logged at', async () => {
    const onDelete = vi.fn()
    const { onSave, user } = setup({ initial: { date: '2026-10-01', value: 8, note: 'Paint', rate: 30 }, onDelete })
    expect(screen.getByRole('heading', { name: 'Edit Hours' })).toBeInTheDocument()
    expect(screen.getByText('Logged at $30.00/hr')).toBeInTheDocument()
    const hours = screen.getByRole('textbox', { name: 'Hours' })
    await user.clear(hours)
    await user.type(hours, '6')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSave).toHaveBeenCalledWith('2026-10-01', 6, 'Paint', {})
  })

  it('needs two taps to delete', async () => {
    const onDelete = vi.fn()
    const { user } = setup({ initial: { date: '2026-10-01', value: 8, note: '' }, onDelete })
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onDelete).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Tap again to delete' }))
    expect(onDelete).toHaveBeenCalledOnce()
  })

  it('logs a timed session from the filled-in hours', async () => {
    const { onSave, user } = setup({ prefill: { date: '2026-10-21', value: 7.75 }, onDiscard: vi.fn() })
    expect(screen.getByRole('heading', { name: 'Log Hours' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Date/)).toHaveValue('2026-10-21')
    expect(screen.getByRole('textbox', { name: 'Hours' })).toHaveValue('7.75')
    await user.click(screen.getByRole('button', { name: 'Log Hours' }))
    expect(onSave).toHaveBeenCalledWith('2026-10-21', 7.75, '', {})
  })

  it('needs two taps to discard a timed session', async () => {
    const onDiscard = vi.fn()
    const { onSave, onClose, user } = setup({ prefill: { date: '2026-10-21', value: 2 }, onDiscard })
    await user.click(screen.getByRole('button', { name: 'Discard session' }))
    expect(onDiscard).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Tap again to discard session' }))
    expect(onDiscard).toHaveBeenCalledOnce()
    expect(onSave).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('renders nothing when closed', () => {
    setup({ open: false })
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })

  describe('giving hours to jobs', () => {
    const jobs = [
      makeJob({ id: 'alder', name: 'Alder St' }),
      makeJob({ id: 'oak', name: 'Oak Ave' }),
      makeJob({ id: 'barn', name: 'Old Barn', isArchived: true }),
    ]
    const hours = () => screen.getByRole('textbox', { name: 'Hours' })
    const job = (n: number) => screen.getByRole('combobox', { name: `Job ${n}` })
    const jobHours = (n: number) => screen.getByRole('textbox', { name: `Hours for job ${n}` })

    it('splits a day across jobs, each new line starting with what’s left', async () => {
      const { onSave, user } = setup({ jobs })
      await user.type(hours(), '8')
      await user.click(screen.getByRole('button', { name: 'Add job' }))
      await user.selectOptions(job(1), 'Alder St')
      await user.clear(jobHours(1))
      await user.type(jobHours(1), '5')
      expect(screen.getByText('3 hrs not given to a job')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Add job' }))
      expect(jobHours(2)).toHaveValue('3')
      await user.selectOptions(job(2), 'Oak Ave')
      expect(screen.getByText('All hours given to jobs')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Log Hours' }))
      expect(onSave).toHaveBeenCalledWith('2026-10-22', 8, '', { alder: 5, oak: 3 })
    })

    it('can leave some hours unassigned', async () => {
      const { onSave, user } = setup({ jobs })
      await user.type(hours(), '8')
      await user.click(screen.getByRole('button', { name: 'Add job' }))
      await user.selectOptions(job(1), 'Alder St')
      await user.clear(jobHours(1))
      await user.type(jobHours(1), '6')
      await user.click(screen.getByRole('button', { name: 'Log Hours' }))
      expect(onSave).toHaveBeenCalledWith('2026-10-22', 8, '', { alder: 6 })
    })

    it('won’t save more hours given to jobs than were worked', async () => {
      const { onSave, user } = setup({ jobs, initial: { date: '2026-10-01', value: 8, note: '', split: { alder: 5, oak: 3 } } })
      await user.clear(hours())
      await user.type(hours(), '6')
      expect(screen.getByText('That’s 2 hrs more than the hours worked')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
      await user.click(screen.getByRole('button', { name: 'Remove job 2' }))
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onSave).toHaveBeenCalledWith('2026-10-01', 6, '', { alder: 5 })
    })

    it('won’t save a line with hours but no job picked', async () => {
      const { user } = setup({ jobs })
      await user.type(hours(), '8')
      await user.click(screen.getByRole('button', { name: 'Add job' }))
      expect(screen.getByText('Pick a job and hours for each line, or remove it')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Log Hours' })).toBeDisabled()
    })

    it('only offers archived jobs on a line that already has one', async () => {
      const { user } = setup({ jobs, initial: { date: '2026-10-01', value: 8, note: '', split: { barn: 8 } } })
      expect(job(1)).toHaveDisplayValue('Old Barn')
      await user.click(screen.getByRole('button', { name: 'Add job' }))
      expect(screen.getAllByRole('option', { name: 'Old Barn' })).toHaveLength(1)
    })

  })

  describe('giving payments to jobs', () => {
    const jobs = [
      makeJob({ id: 'alder', name: 'Alder St' }),
      makeJob({ id: 'oak', name: 'Oak Ave' }),
    ]
    const amount = () => screen.getByRole('textbox', { name: 'Amount ($)' })
    const job = (n: number) => screen.getByRole('combobox', { name: `Job ${n}` })
    const jobAmount = (n: number) => screen.getByRole('textbox', { name: `Amount for job ${n}` })

    it('splits a payment across jobs, each new line starting with what’s left', async () => {
      const { onSave, user } = setup({ jobs, kind: 'payment' })
      await user.type(amount(), '500')
      await user.click(screen.getByRole('button', { name: 'Add job' }))
      expect(jobAmount(1)).toHaveValue('500')
      await user.selectOptions(job(1), 'Alder St')
      await user.clear(jobAmount(1))
      await user.type(jobAmount(1), '320.10')
      expect(screen.getByText('$179.90 not given to a job')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Add job' }))
      expect(jobAmount(2)).toHaveValue('179.9')
      await user.selectOptions(job(2), 'Oak Ave')
      expect(screen.getByText('All of it given to jobs')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Add Payment' }))
      expect(onSave).toHaveBeenCalledWith('2026-10-22', 500, '', { alder: 320.1, oak: 179.9 })
    })

    it('can leave some of a payment unassigned', async () => {
      const { onSave, user } = setup({ jobs, kind: 'payment' })
      await user.type(amount(), '250')
      await user.click(screen.getByRole('button', { name: 'Add job' }))
      await user.selectOptions(job(1), 'Oak Ave')
      await user.clear(jobAmount(1))
      await user.type(jobAmount(1), '100')
      await user.click(screen.getByRole('button', { name: 'Add Payment' }))
      expect(onSave).toHaveBeenCalledWith('2026-10-22', 250, '', { oak: 100 })
    })

    it('a payment without jobs saves an empty split', async () => {
      const { onSave, user } = setup({ jobs, kind: 'payment' })
      await user.type(amount(), '250')
      await user.click(screen.getByRole('button', { name: 'Add Payment' }))
      expect(onSave).toHaveBeenCalledWith('2026-10-22', 250, '', {})
    })

    it('edits a payment’s split, and won’t save more given to jobs than was paid', async () => {
      const { onSave, user } = setup({ jobs, kind: 'payment', initial: { date: '2026-10-01', value: 500, note: 'Week', split: { alder: 300, oak: 200 } } })
      expect(job(1)).toHaveDisplayValue('Alder St')
      expect(jobAmount(2)).toHaveValue('200')
      await user.clear(amount())
      await user.type(amount(), '450')
      expect(screen.getByText('That’s $50.00 more than the payment')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
      await user.clear(jobAmount(2))
      await user.type(jobAmount(2), '150')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(onSave).toHaveBeenCalledWith('2026-10-01', 450, 'Week', { alder: 300, oak: 150 })
    })

    it('won’t save a line with an amount but no job picked', async () => {
      const { user } = setup({ jobs, kind: 'payment' })
      await user.type(amount(), '250')
      await user.click(screen.getByRole('button', { name: 'Add job' }))
      expect(screen.getByText('Pick a job and an amount for each line, or remove it')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Add Payment' })).toBeDisabled()
    })
  })
})
