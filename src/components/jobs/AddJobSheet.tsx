import { useEffect, useRef, useState } from 'react'
import { DEFAULT_JOB_COLOR } from '../../constants/colors'
import { addJob } from '../../services/jobService'
import { formatPhone } from '../../lib/format'
import { AddressInput } from '../ui/AddressInput'
import { BottomSheet } from '../ui/BottomSheet'
import { JobIcon } from '../ui/JobIcon'
import { JobLookSheet } from './JobLookSheet'
import { Field } from '../ui/Field'
import { SubmitButton } from '../ui/SubmitButton'

interface Props {
  open: boolean
  onClose: () => void
}

export function AddJobSheet({ open, onClose }: Props) {
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [color, setColor] = useState(DEFAULT_JOB_COLOR)
  const [icon, setIcon] = useState<string | null>(null)
  const [clientName, setClientName] = useState('')
  const [clientPhone, setClientPhone] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)
  const [lookOpen, setLookOpen] = useState(false)

  useEffect(() => {
    if (open) setTimeout(() => nameRef.current?.focus(), 100)
  }, [open])

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!name.trim()) return
    addJob({
      name: name.trim(),
      address: address.trim(),
      color,
      icon: icon ?? undefined,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
    })
    setName('')
    setAddress('')
    setColor(DEFAULT_JOB_COLOR)
    setIcon(null)
    setClientName('')
    setClientPhone('')
    onClose()
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="Add Job">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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
              ref={nameRef}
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
          label="Add Job"
          disabled={!name.trim()}
          color={color}
        />
      </form>
    </BottomSheet>
  )
}
