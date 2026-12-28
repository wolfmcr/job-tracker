import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { formatDate } from '../lib/format'
import { makeJob, makeReceipt, makeShoppingItem, makeTask } from '../test/fixtures'
import type { Job } from '../types'
import { JobDetailScreen } from './JobDetailScreen'

const state = vi.hoisted(() => ({
  job: { job: null as Job | null, loading: true },
  items: [] as unknown[],
  tasks: [] as unknown[],
  receipts: [] as unknown[],
  timeEntries: [] as unknown[],
  payments: [] as unknown[],
  navigate: vi.fn(),
}))

vi.mock('@tanstack/react-router', () => ({
  useParams: () => ({ jobId: 'job-1' }),
  useNavigate: () => state.navigate,
}))
vi.mock('../hooks/useJob', () => ({ useJob: () => state.job }))
vi.mock('../hooks/useJobItems', () => ({
  useShoppingItems: () => ({ items: state.items, loading: false }),
  useTasks: () => ({ items: state.tasks, loading: false }),
}))
vi.mock('../hooks/useReceipts', () => ({
  useJobReceipts: () => ({ receipts: state.receipts, loading: false }),
  useReceiptPhoto: () => null,
}))
vi.mock('../hooks/useEmployee', () => ({
  useEmployee: () => ({ employee: { id: 'e', name: 'Sam' }, loading: false }),
  useEmployeeLedger: () => ({ timeEntries: state.timeEntries, payments: state.payments }),
}))
vi.mock('../services/jobService', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return Object.fromEntries(Object.keys(actual).map(name => [name, vi.fn()]))
})

beforeEach(() => {
  state.job = { job: null, loading: true }
  state.items = []
  state.tasks = []
  state.receipts = []
  state.timeEntries = []
  state.payments = []
})

describe('JobDetailScreen', () => {
  it('shows a spinner while the job loads', () => {
    render(<JobDetailScreen />)
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    expect(screen.queryByText(/doesn’t exist/)).not.toBeInTheDocument()
  })

  it('says so when the job doesn’t exist, with a way back', () => {
    state.job = { job: null, loading: false }
    render(<JobDetailScreen />)
    expect(screen.getByText('This job doesn’t exist any more.')).toBeInTheDocument()
    screen.getByRole('button', { name: 'Back to jobs' }).click()
    expect(state.navigate).toHaveBeenCalledWith({ to: '/jobs' })
  })

  it('lists tasks above the shopping list', () => {
    state.job = { job: makeJob(), loading: false }
    state.tasks = [makeTask({ text: 'Paint door' })]
    state.items = [makeShoppingItem({ name: 'Primer' })]
    render(<JobDetailScreen />)
    expect(screen.getByRole('heading', { name: 'Alder St' })).toBeInTheDocument()
    const headings = screen.getAllByText(/^(Tasks|Shopping)$/).map(h => h.textContent)
    expect(headings).toEqual(['Tasks', 'Shopping'])
    const taskPosition = screen.getByText('Paint door').compareDocumentPosition(screen.getByText('Primer'))
    expect(taskPosition & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('archived jobs are view-only with a restore button', () => {
    state.job = { job: makeJob({ isArchived: true }), loading: false }
    render(<JobDetailScreen />)
    expect(screen.getByText('Archived')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Restore job' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add/ })).not.toBeInTheDocument()
    expect(within(document.body).queryByRole('button', { name: 'Complete job' })).not.toBeInTheDocument()
  })

  it('shows only this job’s receipt lines, with its share of tax, below shopping', () => {
    state.job = { job: makeJob(), loading: false }
    state.items = [makeShoppingItem({ name: 'Primer' })]
    state.receipts = [makeReceipt({
      store: 'Hardware Co',
      tax: 8,
      total: 108,
      items: [
        { name: 'Studs', amount: 60, jobId: 'job-1' },
        { name: 'Screws', amount: 25, jobId: 'job-1' },
        { name: 'Roller', amount: 15, jobId: 'job-2' },
      ],
    })]
    render(<JobDetailScreen />)
    const headings = screen.getAllByText(/^(Shopping|Expenses)$/).map(h => h.textContent)
    expect(headings).toEqual(['Shopping', 'Expenses'])
    expect(screen.getByText('Studs')).toBeInTheDocument()
    expect(screen.getByText('Screws')).toBeInTheDocument()
    expect(screen.queryByText('Roller')).not.toBeInTheDocument()
    expect(screen.getByText('$6.80')).toBeInTheDocument()
    expect(screen.getAllByText('$91.80')).toHaveLength(2) // the receipt's lines and the section total
  })

  it('has no expenses section when the job has no receipts', () => {
    state.job = { job: makeJob(), loading: false }
    render(<JobDetailScreen />)
    expect(screen.queryByText('Expenses')).not.toBeInTheDocument()
  })

  it('shows the hours given to this job, at the rate each was logged at', () => {
    state.job = { job: makeJob(), loading: false }
    state.timeEntries = [
      { id: 'a', date: '2026-12-01', hours: 8, rate: 30, note: 'Framing', jobHours: { 'job-1': 5, other: 3 } },
      { id: 'b', date: '2026-12-02', hours: 4, rate: 35, note: '', jobHours: { 'job-1': 4 } },
      { id: 'c', date: '2026-12-03', hours: 6, rate: 30, note: '' },
    ]
    render(<JobDetailScreen />)
    expect(screen.getByText('Labour')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '$0.00 paid of $290.00 labour' })).toBeInTheDocument()
    expect(screen.getByText('9 hrs by Sam')).toBeInTheDocument()
    expect(screen.getByText('5 hrs')).toBeInTheDocument()
    expect(screen.getByText('Framing')).toBeInTheDocument()
  })

  it('has no Labour section when no hours or payments were given to the job', () => {
    state.job = { job: makeJob(), loading: false }
    state.payments = [{ id: 'p', date: '2026-12-04', amount: 100, note: '', jobAmounts: { other: 100 } }]
    render(<JobDetailScreen />)
    expect(screen.queryByText('Labour')).not.toBeInTheDocument()
  })

  describe('payments given to the job', () => {
    const hours = [
      { id: 'a', date: '2026-12-01', hours: 8, rate: 30, note: '', jobHours: { 'job-1': 8 } },
      { id: 'b', date: '2026-12-03', hours: 4, rate: 30, note: '', jobHours: { 'job-1': 2 } },
    ]

    it('shows what’s been paid and what’s still to pay, with the payments among the hours', () => {
      state.job = { job: makeJob(), loading: false }
      state.timeEntries = hours
      state.payments = [
        { id: 'p1', date: '2026-12-02', amount: 500, note: 'Week 1', jobAmounts: { 'job-1': 200.5, other: 299.5 } },
        { id: 'p2', date: '2026-12-04', amount: 50, note: '', jobAmounts: { 'job-1': 50 } },
        { id: 'p3', date: '2026-12-05', amount: 900, note: '' },
      ]
      render(<JobDetailScreen />)
      expect(screen.getByText('Owed', { selector: 'p' })).toBeInTheDocument()
      expect(screen.getByRole('img', { name: '$250.50 paid of $300.00 labour' })).toBeInTheDocument()
      expect(screen.getByText('$49.50', { selector: 'p' })).toBeInTheDocument()
      expect(screen.getByText('−$200.50')).toBeInTheDocument()
      expect(screen.getByText('Payment · Week 1')).toBeInTheDocument()
      expect(screen.queryByText('−$900.00')).not.toBeInTheDocument()
      const newestFirst = ['2026-12-04', '2026-12-03', '2026-12-02', '2026-12-01'].map(d => screen.getByText(formatDate(d)))
      newestFirst.slice(1).forEach((row, i) =>
        expect(newestFirst[i].compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy())
    })

    it('owes all of it when nothing has been given to the job', () => {
      state.job = { job: makeJob(), loading: false }
      state.timeEntries = hours
      render(<JobDetailScreen />)
      expect(screen.getByText('Owed', { selector: 'p' })).toBeInTheDocument()
      expect(screen.getByText('$300.00', { selector: 'p' })).toBeInTheDocument()
      expect(screen.getByRole('img', { name: '$0.00 paid of $300.00 labour' })).toBeInTheDocument()
    })

    it('says paid in full, or paid ahead', () => {
      state.job = { job: makeJob(), loading: false }
      state.timeEntries = hours
      state.payments = [{ id: 'p', date: '2026-12-04', amount: 300, note: '', jobAmounts: { 'job-1': 300 } }]
      const { unmount } = render(<JobDetailScreen />)
      expect(screen.getByText('Paid in full')).toBeInTheDocument()
      expect(screen.queryByText(/^Owed/)).not.toBeInTheDocument()
      unmount()
      state.payments = [{ id: 'p', date: '2026-12-04', amount: 320, note: '', jobAmounts: { 'job-1': 320 } }]
      render(<JobDetailScreen />)
      expect(screen.getByText('Paid ahead')).toBeInTheDocument()
      expect(screen.getByText('$20.00', { selector: 'p' })).toBeInTheDocument()
    })

    it('shows the section for a job that only has payments', () => {
      state.job = { job: makeJob(), loading: false }
      state.payments = [{ id: 'p', date: '2026-12-04', amount: 100, note: '', jobAmounts: { 'job-1': 100 } }]
      render(<JobDetailScreen />)
      expect(screen.getByText('Labour')).toBeInTheDocument()
      expect(screen.getByText('Paid ahead')).toBeInTheDocument()
      expect(screen.getByRole('img', { name: '$100.00 paid of $0.00 labour' })).toBeInTheDocument()
      expect(screen.queryByText(/by Sam/)).not.toBeInTheDocument()
    })
  })
})
