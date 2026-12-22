import { useId, type Ref } from 'react'
import { FieldLabel } from './field'

/** Desplegable del sistema: el nativo (teclado y lector de pantalla incluidos) con la flecha del sistema. */
export function SelectField({
  label,
  value,
  onChange,
  options,
  empty,
  error,
  shortcut,
  selectRef
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: readonly { id: string; name: string }[]
  /** Texto de la opción sin elegir; sin él, siempre hay una elegida. */
  empty?: string
  error?: string
  shortcut?: string
  selectRef?: Ref<HTMLSelectElement>
}) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div className="field">
      <FieldLabel htmlFor={id} label={label} shortcut={shortcut} />
      <span className="select">
        <select
          ref={selectRef}
          id={id}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          aria-keyshortcuts={shortcut}
          onChange={(event) => onChange(event.target.value)}
        >
          {empty !== undefined && <option value="">{empty}</option>}
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <svg className="select__arrow" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
          <path d="M3 6l5 5 5-5" />
        </svg>
      </span>
      <p id={errorId} className="field__error" role="alert">
        {error ?? ''}
      </p>
    </div>
  )
}
