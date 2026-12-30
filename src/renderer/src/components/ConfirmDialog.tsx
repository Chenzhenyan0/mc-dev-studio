import { AlertCircle, HelpCircle } from 'lucide-react'
import Modal from './Modal'

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmDialog({ open, title, message, confirmLabel, cancelLabel = '取消', danger = false, busy = false, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} labelledBy="confirm-dialog-title" size="sm" busy={busy}>
      <div className="confirm-dialog">
        <span className={`confirm-icon ${danger ? 'danger' : ''}`}>{danger ? <AlertCircle size={25} /> : <HelpCircle size={25} />}</span>
        <h2 id="confirm-dialog-title">{title}</h2>
        <p>{message}</p>
        <div className="confirm-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy} data-initial-focus>{cancelLabel}</button>
          <button type="button" className={`btn ${danger ? 'btn-danger-solid' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>{busy ? '请稍候…' : confirmLabel}</button>
        </div>
      </div>
    </Modal>
  )
}
