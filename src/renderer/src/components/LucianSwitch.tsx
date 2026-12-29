// Lucian UX/UI Prompt #433 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#433
interface LucianSwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  id?: string
}

export default function LucianSwitch({ checked, onChange, label, id }: LucianSwitchProps) {
  return (
    <label className="ux u433-row u433-sw-row lucian-switch">
      <input
        id={id}
        className="u433-in"
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="u433-sw" aria-hidden="true" />
      <span>{label}</span>
    </label>
  )
}
