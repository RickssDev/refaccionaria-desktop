import { useId, type Ref } from 'react'

/** Etiqueta de un campo, con su tecla a la derecha si la tiene. */
export function FieldLabel({ htmlFor, label, shortcut }: { htmlFor: string; label: string; shortcut?: string }) {
  return (
    <label htmlFor={htmlFor} className={shortcut ? 'field__label' : undefined}>
      {shortcut ? <span>{label}</span> : label}
      {shortcut && <kbd>{shortcut}</kbd>}
    </label>
  )
}

/**
 * Campo con su error junto al campo: la región `role="alert"` está montada desde el principio y
 * solo cambia su texto; el campo la cita con `aria-describedby` y marca `aria-invalid`.
 */
export function Field({
  label,
  value,
  onChange,
  error,
  type = 'password',
  inputRef,
  autoComplete = 'off',
  hint,
  shortcut,
  mono,
  warning,
  numeric,
  readOnly,
  describedBy,
  errorId: sharedErrorId
}: {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  type?: 'text' | 'password' | 'search'
  inputRef?: Ref<HTMLInputElement>
  autoComplete?: string
  hint?: string
  /** Tecla que lleva a este campo, visible en su etiqueta (P21). */
  shortcut?: string
  /** Códigos, medidas e importes en la letra de ancho fijo del sistema. */
  mono?: boolean
  /** Aviso que no impide guardar (CA5, CA7). */
  warning?: string
  numeric?: boolean
  /** Se lee y se enfoca, pero no se cambia; el motivo va en `hint`. */
  readOnly?: boolean
  /** Un texto de la pantalla que hay que oír antes de escribir aquí. */
  describedBy?: string
  /** El error se escribe en otro elemento, común a varios campos. */
  errorId?: string
}) {
  const id = useId()
  const errorId = sharedErrorId ?? `${id}-error`
  const hintId = `${id}-hint`
  const warningId = `${id}-warning`
  return (
    <div className="field">
      <FieldLabel htmlFor={id} label={label} shortcut={shortcut} />
      <input
        ref={inputRef}
        id={id}
        className={mono ? 'mono' : undefined}
        type={type}
        inputMode={numeric ? 'numeric' : undefined}
        aria-keyshortcuts={shortcut}
        value={value}
        readOnly={readOnly}
        autoComplete={autoComplete}
        spellCheck={false}
        aria-invalid={error ? true : undefined}
        aria-describedby={[describedBy, hint && hintId, warning !== undefined && warningId, errorId].filter(Boolean).join(' ')}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
      {warning !== undefined && (
        <p id={warningId} className="field__warning" role="status">
          {warning}
        </p>
      )}
      {!sharedErrorId && (
        <p id={errorId} className="field__error" role="alert">
          {error ?? ''}
        </p>
      )}
    </div>
  )
}
