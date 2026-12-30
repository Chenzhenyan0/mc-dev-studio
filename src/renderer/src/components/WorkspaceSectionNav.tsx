import { useEffect, useRef, useState } from 'react'

export interface WorkspaceSection {
  id: string
  label: string
}

export default function WorkspaceSectionNav({ sections, ariaLabel }: { sections: WorkspaceSection[]; ariaLabel: string }) {
  const [active, setActive] = useState(sections[0]?.id ?? '')
  const navRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const update = () => {
      const elements = sections.map((section) => document.getElementById(section.id)).filter((element): element is HTMLElement => Boolean(element))
      if (elements.length === 0) return
      const threshold = 160
      const current = [...elements].reverse().find((element) => element.getBoundingClientRect().top <= threshold) ?? elements[0]
      setActive(current.id)
    }
    update()
    const scroller = navRef.current?.closest('.view-scroll')
    const target: EventTarget = scroller ?? window
    target.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      target.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [sections])

  function go(id: string) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' })
  }

  return (
    <nav className="workspace-section-nav" aria-label={ariaLabel} ref={navRef}>
      {sections.map((section, index) => (
        <button
          key={section.id}
          type="button"
          className={active === section.id ? 'active' : ''}
          aria-current={active === section.id ? 'step' : undefined}
          onClick={() => go(section.id)}
        >
          <span className="workspace-nav-number">{String(index + 1).padStart(2, '0')}</span>
          <span>{section.label}</span>
        </button>
      ))}
    </nav>
  )
}
