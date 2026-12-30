// Lucian UX/UI Prompt #039 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#039
import { useLayoutEffect, useRef, type ReactNode } from 'react'

export interface LucianTabItem {
  id: string
  label: ReactNode
}

interface LucianTabsProps {
  items: LucianTabItem[]
  value: string
  onChange: (id: string) => void
  ariaLabel: string
}

export default function LucianTabs({ items, value, onChange, ariaLabel }: LucianTabsProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const root = rootRef.current
    const pill = pillRef.current
    if (!root || !pill) return
    const update = () => {
      const active = root.querySelector<HTMLButtonElement>('[aria-selected="true"]')
      if (!active) return
      pill.style.setProperty('--x', `${active.offsetLeft}px`)
      pill.style.setProperty('--w', `${active.offsetWidth}px`)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(root)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [items.length, value])

  return (
    <div className="ux u039 lucian-tabs" role="tablist" aria-label={ariaLabel} ref={rootRef}>
      <span className="u039-pill" aria-hidden="true" ref={pillRef} />
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          className="u039-tab"
          aria-selected={value === item.id}
          tabIndex={value === item.id ? 0 : -1}
          onKeyDown={(event) => {
            const buttons = rootRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
            if (!buttons?.length) return
            const index = items.indexOf(item)
            const target = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
              : event.key === 'ArrowLeft' ? (index + items.length - 1) % items.length
              : event.key === 'ArrowRight' ? (index + 1) % items.length : null
            if (target === null) return
            event.preventDefault()
            buttons[target].focus()
            onChange(items[target].id)
          }}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
