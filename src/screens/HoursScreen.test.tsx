import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as service from '../services/employeeService'
import { makeJob, makeReceipt } from '../test/fixtures'
import { ts } from '../test/timestamp'
import type { Employee, Job, Payment, Receipt, TimeEntry, Timer } from '../types'
import { HoursScreen } from './HoursScreen'

const MIN = 60_000
const now = new Date(2026, 10, 16, 15, 0).getTime()

const state = vi.hoisted(() => ({
  employee: null as Employee | null,
  timeEntries: [] as TimeEntry[],
  payments: [] as Payment[],
  reimbursements: [] as Receipt[],
  jobs: [] as Job[],
  archivedJobs: [] as Job[],
}))

vi.mock('../hooks/useEmployee', () => ({
  useEmployee: () => ({ employee: state.employee, loading: false }),
  useEmployeeLedger: () => ({ timeEntries: state.timeEntries, payments: state.payments }),
}))
vi.mock('../hooks/useReceipts', () => ({
  useEmployeeReimbursements: () => ({ reimbursements: state.reimbursements, loading: false }),
  useReceiptPhoto: () => null,
}))
vi.mock('../services/receiptService', () => ({ newReceiptId: () => 'new-id', updateReceipt: vi.fn(), addReceipt: vi.fn() }))
vi.mock('../hooks/useJobs', () => ({
  useJobs: () => ({ jobs: state.jobs, loading: false }),
  useArchivedJobs: () => ({ jobs: state.archivedJobs, loading: false }),
}))
vi.mock('../services/employeeService', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return Object.fromEntries(Object.keys(actual).map(name => [name, vi.fn()]))
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(now)
  vi.clearAllMocks()
  state.timeEntries = []
  state.payments = []
  state.reimbursements = []
  state.jobs = []
  state.archivedJobs = []
})
afterEach(() => vi.useRealTimers())

function setup(timer?: Timer) {
  state.employee = { id: 'e', name: 'Sam', hourlyRate: 30, timer, createdAt: ts(0) }
  render(<HoursScreen />)
  return userEvent.setup()
}

const running: Timer = { startedAt: ts(now - (7 * 60 + 52) * MIN), pausedAt: null, pausedMs: 0 }

describe('HoursScreen timer', () => {
  it('starts the timer', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Start timer' }))
    expect(service.startTimer).toHaveBeenCalledWith('e')
    expect(screen.getByRole('button', { name: 'Log hours' })).toBeInTheDocument()
  })

  it('swaps Log hours for the timer while it runs', () => {
    setup(running)
    expect(screen.getByRole('timer')).toHaveTextContent('7:52:00')
    expect(screen.queryByRole('button', { name: 'Start timer' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log hours' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add payment' })).toBeInTheDocument()
  })

  it('stop pauses it and fills in the hours to the nearest 15 minutes', async () => {
    const user = setup(running)
    await user.click(screen.getByRole('button', { name: 'Stop' }))
    expect(service.pauseTimer).toHaveBeenCalledWith('e', running)
    expect(screen.getByRole('textbox', { name: 'Hours' })).toHaveValue('7.75')
    expect(screen.getByText('Timed 7:52:00, rounded to 7.75 hrs')).toBeInTheDocument()
    expect(screen.getByLabelText(/Date/)).toHaveValue('2026-11-16')

    await user.type(screen.getByRole('textbox', { name: 'Note' }), 'Framing')
    await user.click(screen.getByRole('button', { name: 'Log Hours' }))
    expect(service.logTimerSession).toHaveBeenCalledWith('e', '2026-11-16', 7.75, 30, 'Framing', {})
  })

  it('can discard the stopped session instead', async () => {
    const user = setup(running)
    await user.click(screen.getByRole('button', { name: 'Stop' }))
    await user.click(screen.getByRole('button', { name: 'Discard session' }))
    await user.click(screen.getByRole('button', { name: 'Tap again to discard session' }))
    expect(service.discardTimer).toHaveBeenCalledWith('e')
    expect(service.logTimerSession).not.toHaveBeenCalled()
  })
})

const alder = makeJob({ id: 'alder', name: 'Alder St', color: '#ff0000' })
const oak = makeJob({ id: 'oak', name: 'Oak Ave', color: '#00ff00' })
const entry = (fields: Partial<TimeEntry>): TimeEntry =>
  ({ id: 'x', date: '2026-11-16', hours: 8, rate: 30, note: '', createdAt: ts(0), ...fields })

describe('HoursScreen job hours', () => {
  it('gives a stopped session’s hours to a job', async () => {
    state.jobs = [alder, oak]
    const user = setup(running)
    await user.click(screen.getByRole('button', { name: 'Stop' }))
    await user.click(screen.getByRole('button', { name: 'Add job' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Job 1' }), 'Oak Ave')
    await user.click(screen.getByRole('button', { name: 'Log Hours' }))
    expect(service.logTimerSession).toHaveBeenCalledWith('e', '2026-11-16', 7.75, 30, '', { oak: 7.75 })
  })

  it('history shows which jobs each entry’s hours went to, and what’s still unassigned', () => {
    state.jobs = [alder, oak]
    state.timeEntries = [
      entry({ id: 'split', date: '2026-11-16', jobHours: { alder: 5, oak: 2 } }),
      entry({ id: 'old', date: '2026-11-10' }),
    ]
    setup()
    expect(screen.getByText('Alder St')).toBeInTheDocument()
    expect(screen.getByText('5h')).toBeInTheDocument()
    expect(screen.getByText('Oak Ave')).toBeInTheDocument()
    expect(screen.getByText('1h no job')).toBeInTheDocument()
    expect(screen.getByText('No job yet')).toBeInTheDocument()
  })

  it('assigns an older entry’s hours later, by editing it', async () => {
    state.jobs = [alder]
    state.timeEntries = [entry({ id: 'old' })]
    const user = setup()
    await user.click(screen.getByText('No job yet'))
    await user.click(screen.getByRole('button', { name: 'Add job' }))
    expect(screen.getByRole('textbox', { name: 'Hours for job 1' })).toHaveValue('8')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Job 1' }), 'Alder St')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(service.updateTimeEntry).toHaveBeenCalledWith('e', 'old', '2026-11-16', 8, '', { alder: 8 })
  })

  it('still names an archived job an entry gave hours to', () => {
    state.archivedJobs = [makeJob({ id: 'gone', name: 'Old Barn', isArchived: true })]
    state.timeEntries = [entry({ jobHours: { gone: 8 } })]
    setup()
    expect(screen.getByText('Old Barn')).toBeInTheDocument()
  })
})

describe('HoursScreen payments to jobs', () => {
  const payment = (fields: Partial<Payment>): Payment => ({ id: 'p', date: '2026-11-16', amount: 500, note: '', createdAt: ts(0), ...fields })

  it('Add payment gives the payment to jobs', async () => {
    state.jobs = [alder, oak]
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Add payment' }))
    await user.type(screen.getByRole('textbox', { name: 'Amount ($)' }), '400')
    await user.click(screen.getByRole('button', { name: 'Add job' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Job 1' }), 'Oak Ave')
    await user.click(screen.getByRole('button', { name: 'Add Payment' }))
    expect(service.addPayment).toHaveBeenCalledWith('e', '2026-11-16', 400, '', { oak: 400 })
  })

  it('history shows which jobs each payment went to, and what’s still unassigned', () => {
    state.jobs = [alder, oak]
    state.payments = [
      payment({ id: 'split', jobAmounts: { alder: 300, oak: 150.5 } }),
      payment({ id: 'old', date: '2026-11-10', amount: 200 }),
    ]
    setup()
    expect(screen.getByText('Alder St')).toBeInTheDocument()
    expect(screen.getByText('$300.00')).toBeInTheDocument()
    expect(screen.getByText('$150.50')).toBeInTheDocument()
    expect(screen.getByText('$49.50 no job')).toBeInTheDocument()
    expect(screen.getByText('No job yet')).toBeInTheDocument()
  })

  it('gives an older payment to a job later, by editing it', async () => {
    state.jobs = [alder]
    state.payments = [payment({ id: 'old', note: 'Week' })]
    const user = setup()
    await user.click(screen.getByText('No job yet'))
    await user.click(screen.getByRole('button', { name: 'Add job' }))
    expect(screen.getByRole('textbox', { name: 'Amount for job 1' })).toHaveValue('500')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Job 1' }), 'Alder St')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(service.updatePayment).toHaveBeenCalledWith('e', 'old', '2026-11-16', 500, 'Week', { alder: 500 })
  })
})

describe('HoursScreen reimbursements', () => {
  const bought = (fields: Partial<Receipt>) => makeReceipt({ paidBy: 'e', ...fields })

  it('Add reimbursement opens a receipt paid by the employee', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Add reimbursement' }))
    expect(screen.getByText('Add Reimbursement')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Type it in instead' }))
    expect(screen.getByRole('button', { name: 'Sam' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('what the employee bought is owed back, and paid back before their hours', () => {
    state.timeEntries = [entry({ id: 'w', hours: 4 })] // 4h × $30 = $120
    state.reimbursements = [bought({ id: 'r', store: 'Lumber Yard', date: '2026-11-15', total: 80, items: [{ name: 'Studs', amount: 80, jobId: 'alder' }], jobIds: ['alder'] })]
    state.payments = [{ id: 'p', date: '2026-11-16', amount: 100, note: '', createdAt: ts(0) }]
    state.jobs = [alder]
    setup()
    expect(screen.getByText('$100.00', { selector: 'p' })).toBeInTheDocument() // owed: 120 + 80 − 100
    expect(screen.getByText('Reimbursed $80.00')).toBeInTheDocument()
    // The $100 settled the $80 first, so $100 of wages is still owed: 3⅓ of the 4 hours
    expect(screen.getByRole('img', { name: '0.67 hrs paid of 4 hrs worked' })).toBeInTheDocument()
    expect(screen.getByText('Reimbursement · Lumber Yard')).toBeInTheDocument()
    expect(screen.getByText('+$80.00')).toBeInTheDocument()
    expect(screen.getByText('Alder St')).toBeInTheDocument()
  })

  it('tapping a reimbursement opens its receipt', async () => {
    state.reimbursements = [bought({ id: 'r', store: 'Lumber Yard' })]
    const user = setup()
    await user.click(screen.getByText('Reimbursement · Lumber Yard'))
    expect(screen.getByText('Receipt')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
  })
})
