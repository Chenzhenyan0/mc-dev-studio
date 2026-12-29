import { useMemo, useState } from 'react'
import { searchItems } from '../../core/versions'

export default function ItemInput(props:{
  value:string, version:string, placeholder?:string, title?:string,
  onChange:(v:string)=>void
}) {
  const [open, setOpen] = useState(false)
  const suggestions = useMemo(
    () => props.value.trim() ? searchItems(props.value, props.version, 6) : [],
    [props.value, props.version]
  )
  return (
    <div className="item-input">
      <input value={props.value} placeholder={props.placeholder} title={props.title}
        onChange={e => { props.onChange(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)} />
      {open && suggestions.length > 0 && (
        <ul className="suggest">
          {suggestions.map(s => (
            <li key={s.id} onMouseDown={e => { e.preventDefault(); props.onChange(s.id); setOpen(false) }}>
              <span>{s.label}</span><code>{s.id}</code>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
