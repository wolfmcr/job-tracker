import { useState } from 'react'
import { useOnOpen } from '../../hooks/useOnOpen'
import { DEFAULT_JOB_COLOR } from '../../constants/colors'
import { updateJob } from '../../services/jobService'
import type { Job } from '../../types'
import { formatPhone } from '../../lib/format'
import { AddressInput } from '../ui/AddressInput'
import { BottomSheet } from '../ui/BottomSheet'
import { JobIcon } from '../ui/JobIcon'
import { JobLookSheet } from './JobLookSheet'
import { Field } from '../ui/Field'
import { SubmitButton } from '../ui/SubmitButton'

interface Props {
  job: Job
  open: boolean
  onClose: () => void
}

export function EditJobSheet({ job, open, onClose }: Props) {
  const [name, setName] = useState(job.name)
  const [address, setAddress] = useState(job.address)
  const [color, setColor] = useState(job.color || DEFAULT_JOB_COLOR)
  const [icon, setIcon] = useState<string | null>(job.icon ?? null)
  const [clientName, setClientName] = useState(job.clientName ?? '')
  const [clientPhone, setClientPhone] = useState(formatPhone(job.clientPhone ?? ''))
  const [lookOpen, setLookOpen] = useState(false)

  useOnOpen(open, () => {
    setName(job.name)
    setAddress(job.address)
    setColor(job.color || DEFAULT_JOB_COLOR)
    setIcon(job.icon ?? null)
    setClientName(job.clientName ?? '')
    setClientPhone(formatPhone(job.clientPhone ?? ''))
  })

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!name.trim()) return
    updateJob(job.id, {
      name: name.trim(),
      address: address.trim(),
      color,
      icon,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
    })
    onClose()
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="Edit Job">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        <div className="flex gap-3 items-end">
          <button
            type="button"
            onClick={() => setLookOpen(true)}
            className="shrink-0 rounded-full border-2 border-white shadow-md"
            aria-label="Colour and icon"
          >
            <JobIcon job={{ name: name || '?', color, icon: icon ?? undefined }} size="xl" />
          </button>
          <JobLookSheet
            open={lookOpen}
            onClose={() => setLookOpen(false)}
            name={name}
            color={color}
            icon={icon}
            onColorChange={setColor}
            onIconChange={setIcon}
          />
          <Field label="Job name" required className="flex-1">
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </Field>
        </div>
        <AddressInput value={address} onChange={setAddress} />
        <Field label="Client name">
          <input
            type="text"
            value={clientName}
            onChange={e => setClientName(e.target.value)}
            autoComplete="off"
            className="w-full px-4 py-3 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </Field>
        <Field label="Client phone">
          <input
            type="tel"
            value={clientPhone}
            onChange={e => setClientPhone(formatPhone(e.target.value))}
            autoComplete="off"
            className="w-full px-4 py-3 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </Field>
        <SubmitButton
          label="Save"
          disabled={!name.trim()}
          color={color}
        />
      </form>
    </BottomSheet>
  )
}
