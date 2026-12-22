import { useId, useState, type KeyboardEvent, type Ref } from 'react'
import { maxYear, vehicleOptions, type VehicleOption } from '@shared/domain/fitment'
import type { ModelOption } from '@shared/schemas/catalog'
import { FieldLabel } from '../components/field'

/**
 * Campo para elegir moto o cuatrimoto escribiendo parte de su nombre («ft150 2020»). ↑ ↓ eligen,
 * `Enter` confirma y `Esc` cierra la lista y deja lo que había.
 */
export function VehicleField({
  label,
  shortcut,
  models,
  value,
  onPick,
  onClear,
  withYear = false,
  error,
  inputRef
}: {
  label: string
  shortcut?: string
  models: readonly ModelOption[]
  /** Texto de lo ya elegido. */
  value: string
  onPick: (option: VehicleOption) => void
  /** Se vació el campo y se confirmó con `Enter`. */
  onClear: () => void
  /** Acepta un año al final. */
  withYear?: boolean
  error?: string
  inputRef?: Ref<HTMLInputElement>
}) {
  const id = useId()
  const listId = `${id}-list`
  const errorId = `${id}-error`
  // `null`: no se está escribiendo y se ve lo elegido.
  const [typed, setTyped] = useState<string | null>(null)
  const [active, setActive] = useState(0)
  const options = typed === null ? [] : vehicleOptions(typed, models, withYear ? maxYear(new Date()) : 0)
  const open = options.length > 0
  const unknown = typed !== null && typed.trim() !== '' && !open
  const current = Math.min(active, options.length - 1)

  const close = () => setTyped(null)
  function pick(option: VehicleOption) {
    close()
    onPick(option)
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape' && typed !== null) {
      // Solo cierra la lista: que no llegue a los atajos de la pantalla.
      event.stopPropagation()
      event.preventDefault()
      close()
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && open) {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((current + step + options.length) % options.length)
    } else if (event.key === 'Enter' && typed !== null) {
      event.preventDefault()
      event.stopPropagation()
      const option = options[current]
      if (option) pick(option)
      else if (typed.trim() === '') {
        close()
        onClear()
      }
    }
  }

  return (
    <div className="field combo">
      <FieldLabel htmlFor={id} label={label} shortcut={shortcut} />
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        value={typed ?? value}
        autoComplete="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${current}` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        aria-keyshortcuts={shortcut}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          setTyped(event.target.value)
          setActive(0)
        }}
        onBlur={close}
        onKeyDown={onKeyDown}
      />
      {open && (
        <ul id={listId} role="listbox" aria-label="Motos que coinciden" className="combo__list">
          {options.map((option, i) => (
            <li
              key={option.modelId}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === current}
              className="combo__option"
              // El campo conserva el foco: el clic elige sin cerrarlo antes.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(option)}
            >
              {option.label}
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="combo__none">
        {unknown ? 'No tenemos registrada esa moto.' : ''}
      </p>
      <p id={errorId} className="field__error" role="alert">
        {error ?? ''}
      </p>
    </div>
  )
}
