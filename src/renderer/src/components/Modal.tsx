import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

interface ModalProps {
  open: boolean
  onClose: () => void
  labelledBy: string
  size?: 'sm' | 'md' | 'lg'
  busy?: boolean
  children: ReactNode
}

export default function Modal({ open, onClose, labelledBy, size = 'md', busy = false, children }: ModalProps) {
  const card = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!open) return
    card.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, busy, onClose])

  if (!open) return null
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <div className={`modal-card modal-${size}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} ref={card}>
        {children}
      </div>
    </div>
  )
}

export function ModalCloseButton({ onClick, disabled = false, label = '关闭' }: { onClick: () => void; disabled?: boolean; label?: string }) {
  return (
    <button type="button" className="modal-close" onClick={onClick} disabled={disabled} aria-label={label} title={label}>
      <X size={18} />
    </button>
  )
}
