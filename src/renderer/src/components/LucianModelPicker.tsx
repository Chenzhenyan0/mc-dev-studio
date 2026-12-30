// Lucian UX/UI Prompt #429 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#429
import { Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

interface LucianModelPickerProps {
  models: string[]
  value: string
  onChange: (model: string) => void
  onClose: () => void
}

function highlight(text: string, query: string) {
  const index = text.toLowerCase().indexOf(query.toLowerCase())
  if (index < 0) return text
  return <>{text.slice(0, index)}<mark>{text.slice(index, index + query.length)}</mark>{text.slice(index + query.length)}</>
}

export default function LucianModelPicker({ models, value, onChange, onClose }: LucianModelPickerProps) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const list = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return models
      .filter((model) => !needle || model.toLowerCase().includes(needle))
      .slice(0, 160)
  }, [models, query])

  useEffect(() => { inputRef.current?.focus() }, [])
  useEffect(() => { setActive(0) }, [query])
  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function choose(index: number) {
    const model = list[index]
    if (!model) return
    onChange(model)
    onClose()
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (list.length === 0) return
      setActive((current) => (current + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(active)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    }
  }

  return (
    <div className="u429 model-picker" role="dialog" aria-label="选择 AI 模型">
      <label className="u429-f">
        <Search size={18} aria-hidden="true" />
        <input
          ref={inputRef}
          className="u429-in"
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="model-options"
          aria-activedescendant={list[active] ? `model-choice-${active}` : undefined}
          aria-autocomplete="list"
          aria-label="搜索模型"
          placeholder="搜索模型 ID，例如 deepseek、aion"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          spellCheck={false}
        />
        <kbd className="u429-kb" aria-hidden="true">esc</kbd>
      </label>
      <div className="u429-dd">
        <div className="u429-lb" id="model-options" ref={listRef} role="listbox" aria-label="模型列表">
          {list.length > 0 ? list.map((model, index) => (
            <div
              key={model}
              id={`model-choice-${index}`}
              className="u429-o"
              role="option"
              aria-selected={index === active}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(index)}
            >
              <span className="u429-ic" aria-hidden="true"><span>{model.split('/')[0].slice(0, 1).toUpperCase()}</span></span>
              <span className="u429-t">{highlight(model, query)}</span>
              <span className="u429-m">{model === value ? '当前' : '选择'}</span>
              <span className="u429-en" aria-hidden="true">↵</span>
            </div>
          )) : <div className="u429-no">没有匹配的模型</div>}
        </div>
      </div>
      {models.length > list.length && <span className="model-picker-note">显示前 {list.length} 个；继续输入可缩小范围</span>}
    </div>
  )
}
