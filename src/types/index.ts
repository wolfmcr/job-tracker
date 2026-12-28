import type { Timestamp } from 'firebase/firestore'

export interface Job {
  id: string
  name: string
  address: string
  color?: string
  // A Lucide icon's name, e.g. 'paint-roller'; without one the job shows its first letter
  icon?: string
  clientName?: string
  clientPhone?: string
  notes?: string
  isDone: boolean
  isArchived: boolean
  createdAt: Timestamp
  updatedAt: Timestamp
}

export interface ShoppingItem {
  id: string
  jobId: string
  jobName?: string
  qty: string
  name: string
  taskId?: string // set when the item belongs to a task's shopping list
  isGot: boolean
  priority?: number
  createdAt: Timestamp
}

export interface Employee {
  id: string
  name: string
  hourlyRate: number
  timer?: Timer // only while a session is being timed
  createdAt: Timestamp
}

// A running (or paused) session. Elapsed time is worked out from these, never stored.
export interface Timer {
  startedAt: Timestamp
  pausedAt: Timestamp | null // set while paused
  pausedMs: number // total of earlier pauses
}

export interface TimeEntry {
  id: string
  date: string // YYYY-MM-DD
  hours: number
  rate: number // hourly rate when logged, so later rate changes don't rewrite history
  note: string
  // Hours given to each job, by job ID. What's left of `hours` is unassigned. Missing on entries
  // logged before jobs could be given hours.
  jobHours?: Record<string, number>
  createdAt: Timestamp
}

export interface Payment {
  id: string
  date: string // YYYY-MM-DD
  amount: number
  note: string
  // Dollars given to each job, by job ID. What's left of `amount` is unassigned. Missing on
  // payments made before payments could be given to jobs.
  jobAmounts?: Record<string, number>
  createdAt: Timestamp
}

export interface ReceiptItem {
  name: string // plain words, e.g. "Joint compound, 4.5 gal"
  printed?: string // the line exactly as on the receipt, when it was read from a photo
  amount: number // dollars; negative for discounts
  jobId: string | null // null = not for a job
}

export interface Receipt {
  id: string
  store: string
  date: string // YYYY-MM-DD
  tax: number
  total: number // what was paid; job shares are split from this
  items: ReceiptItem[]
  jobIds: string[] // distinct item jobIds, so a job's receipts can be queried
  photoPath?: string // Storage path, receipts/{id}.jpg
  // The employee who paid for it out of their own pocket, so it's owed back to them on the Hours
  // tab. Missing when the business paid.
  paidBy?: string
  note: string
  createdAt: Timestamp
}

export interface Task {
  id: string
  jobId: string
  jobName?: string
  text: string
  // Plain bullet points for now; may become a checkable checklist later
  bullets?: string[]
  isDone: boolean
  completedAt?: Timestamp
  dueDate?: string // YYYY-MM-DD
  priority?: number
  createdAt: Timestamp
}
