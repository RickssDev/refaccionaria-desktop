import { useId, type Ref } from 'react'

/**
 * Campo con su error junto al campo: la región `role="alert"` está montada desde el principio y
 * solo cambia su texto; el campo la cita con `aria-describedby` y marca `aria-invalid`.
 */
export function Field({
  label,
  value,
  onChange,
  onBlur,
  error,
  type = 'password',
  inputRef,
  autoComplete = 'off',
  hint,
  mono,
  warning,
  numeric,
  decimal,
  readOnly,
  describedBy,
  errorId: sharedErrorId
}: {
  label: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  error?: string
  type?: 'text' | 'password' | 'search' | 'date'
  inputRef?: Ref<HTMLInputElement>
  autoComplete?: string
  hint?: string
  /** Códigos, medidas e importes en la letra de ancho fijo del sistema. */
  mono?: boolean
  /** Aviso que no impide guardar (CA5, CA7). */
  warning?: string
  numeric?: boolean
  /** Importe: teclado con punto. */
  decimal?: boolean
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
      <label htmlFor={id}>{label}</label>
      <input
        ref={inputRef}
        id={id}
        className={mono ? 'mono' : undefined}
        type={type}
        inputMode={numeric ? 'numeric' : decimal ? 'decimal' : undefined}
        value={value}
        readOnly={readOnly}
        autoComplete={autoComplete}
        spellCheck={false}
        aria-invalid={error ? true : undefined}
        aria-describedby={[describedBy, hint && hintId, warning !== undefined && warningId, errorId].filter(Boolean).join(' ')}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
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
