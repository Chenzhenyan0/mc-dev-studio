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
    const trigger = document.activeElement
    const initial = card.current?.querySelector<HTMLElement>('[data-initial-focus]:not(:disabled)')
    const target = initial ?? card.current
    target?.focus()
    return () => {
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || !card.current) return
      if (event.key === 'Escape' && !busy) {
        event.preventDefault()
        onClose()
      }
      if (event.key !== 'Tab') return
      const controls = Array.from(card.current.querySelectorAll<HTMLElement>(
        'button, input, select, textarea, a[href], summary, [tabindex]'
      )).filter((node) => node.tabIndex >= 0 && !node.matches(':disabled') && node.getClientRects().length > 0)
      const current = document.activeElement
      const outside = !card.current.contains(current) || current === card.current
      if (!controls.length || outside || current === controls[event.shiftKey ? 0 : controls.length - 1]) {
        event.preventDefault()
        ;(controls[event.shiftKey ? controls.length - 1 : 0] ?? card.current).focus()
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
