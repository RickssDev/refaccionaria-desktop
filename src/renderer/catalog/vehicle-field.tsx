import { useId, useState, type KeyboardEvent, type Ref } from 'react'
import { maxYear, OPTIONS_MAX, vehicleOptions, type VehicleOption } from '@shared/domain/fitment'
import type { ModelOption } from '@shared/schemas/catalog'
import { FieldLabel } from '../components/field'

const matches = (n: number) =>
  n === OPTIONS_MAX ? `Se ven ${n} motos; escribe más para acotar.` : n === 1 ? '1 moto coincide.' : `${n} motos coinciden; ↑ ↓ para elegir.`

/**
 * Campo para elegir moto o cuatrimoto escribiendo parte de su nombre («ft150 2020»). ↑ ↓ eligen,
 * `Enter` confirma y `Esc` cierra la lista y deja lo que había. Al salir del campo, lo escrito sin
 * confirmar se descarta, salvo que la pantalla lo lleve en `draft`.
 */
export function VehicleField({
  label,
  shortcut,
  models,
  value,
  onPick,
  onClear,
  withYear = false,
  draft,
  onDraft,
  error,
  inputRef
}: {
  label: string
  shortcut?: string
  models: readonly ModelOption[]
  /** Texto de lo ya elegido. */
  value: string
  onPick: (option: VehicleOption) => void
  /** Se vació el campo: con `Enter` o, si se lleva `draft`, al salir de él. */
  onClear: () => void
  /** Acepta un año al final. */
  withYear?: boolean
  /** Texto escrito sin confirmar (`null`: ninguno), para una captura que no debe perderlo. */
  draft?: string | null
  onDraft?: (text: string | null) => void
  error?: string
  inputRef?: Ref<HTMLInputElement>
}) {
  const id = useId()
  const listId = `${id}-list`
  const errorId = `${id}-error`
  // `null`: no se está escribiendo y se ve lo elegido.
  const [own, setOwn] = useState<string | null>(null)
  const [typed, setTyped] = onDraft ? [draft ?? null, onDraft] : [own, setOwn]
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(0)
  const options = typed === null ? [] : vehicleOptions(typed, models, withYear ? maxYear(new Date()) : 0)
  const open = focused && options.length > 0
  const unknown = focused && options.length === 0 && typed !== null && typed.trim() !== ''
  const current = Math.min(active, options.length - 1)

  const close = () => setTyped(null)
  function pick(option: VehicleOption) {
    close()
    onPick(option)
  }
  function leave() {
    setFocused(false)
    if (!onDraft) return close()
    if (typed?.trim() === '') {
      close()
      onClear()
    }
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
      const next = (current + step + options.length) % options.length
      setActive(next)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' })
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
        onFocus={(event) => {
          setFocused(true)
          event.target.select()
        }}
        onChange={(event) => {
          setTyped(event.target.value)
          setActive(0)
        }}
        onBlur={leave}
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
      {/* Una sola región: a la vista solo cuando no hay lista; las coincidencias ya se ven. */}
      <p role="status" className={unknown ? 'combo__none' : 'sr-only'}>
        {unknown ? 'No tenemos registrada esa moto.' : open ? matches(options.length) : ''}
      </p>
      <p id={errorId} className="field__error" role="alert">
        {error ?? ''}
      </p>
    </div>
  )
}
