// Lucian UX/UI Prompt #435 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#435
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useStudio } from '../store'

export default function ToastHost() {
  const toasts = useStudio((state) => state.toasts)
  const dismiss = useStudio((state) => state.dismissToast)
  if (toasts.length === 0) return null
  return (
    <div className="ux toast-host" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast ${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
          <span className="toast-icon">
            {toast.kind === 'success' ? <CheckCircle2 size={19} /> : toast.kind === 'error' ? <AlertCircle size={19} /> : <Info size={19} />}
          </span>
          <div className="toast-body">
            <strong>{toast.title}</strong>
            {toast.message && <span>{toast.message}</span>}
          </div>
          <button type="button" className="toast-close" onClick={() => dismiss(toast.id)} aria-label="关闭通知"><X size={14} /></button>
        </div>
      ))}
    </div>
  )
}
