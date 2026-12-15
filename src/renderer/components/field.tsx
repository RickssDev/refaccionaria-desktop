import { useId, type Ref } from 'react'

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
  hint
}: {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  type?: 'text' | 'password'
  inputRef?: Ref<HTMLInputElement>
  autoComplete?: string
  hint?: string
}) {
  const id = useId()
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        ref={inputRef}
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        spellCheck={false}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint ? `${hintId} ${errorId}` : errorId}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
      <p id={errorId} className="field__error" role="alert">
        {error ?? ''}
      </p>
    </div>
  )
}
