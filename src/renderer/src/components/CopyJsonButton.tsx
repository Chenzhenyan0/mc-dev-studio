// Lucian UX/UI Prompt #008 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#008
import { useEffect, useState } from 'react'
import { useStudio } from '../store'

async function writeClipboard(value: string) {
  try {
    await navigator.clipboard.writeText(value)
  } catch {
    const area = document.createElement('textarea')
    const previous = document.activeElement
    area.value = value
    area.style.cssText = 'position:fixed;opacity:0;pointer-events:none'
    document.body.appendChild(area)
    try {
      area.select()
      if (!document.execCommand('copy')) throw new Error('复制失败')
    } finally {
      area.remove()
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true })
    }
  }
}

export default function CopyJsonButton({ value }: { value: string }) {
  const [receipt, setReceipt] = useState<{ text: string } | null>(null)
  const copied = receipt?.text === value
  useEffect(() => {
    if (!receipt) return
    const timer = window.setTimeout(() => setReceipt(null), 1800)
    return () => window.clearTimeout(timer)
  }, [receipt])

  async function copy() {
    try {
      await writeClipboard(value)
      setReceipt({ text: value })
    } catch {
      useStudio.getState().toast('error', '复制失败', '请在预览区选中文本后按 Ctrl+C。')
    }
  }

  return (
    <div className={`ux u008 ${copied ? 'is-copied' : ''}`}>
      <button type="button" className="u008-btn preview-copy-btn" onClick={copy} disabled={!value} title="复制当前 JSON" aria-label="复制当前 JSON">
        <svg className="u008-cp" viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" /></svg>
        <svg className="u008-ok" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2L18.5 8" /></svg>
      </button>
      <span className="u008-tip" role="status">{copied ? '已复制' : ''}</span>
    </div>
  )
}
