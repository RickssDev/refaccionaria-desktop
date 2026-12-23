import type { ReactNode, Ref } from 'react'

/** Botón del sistema con atajo visible opcional (`<kbd>`), P21. */
export function Button({
  children,
  shortcut,
  onClick,
  ref,
  variant = 'primary',
  type = 'button',
  disabled,
  busy,
  id
}: {
  children: ReactNode
  shortcut?: string
  onClick?: () => void
  ref?: Ref<HTMLButtonElement>
  variant?: 'primary' | 'secondary' | 'quiet' | 'row' | 'stock'
  type?: 'button' | 'submit'
  disabled?: boolean
  /** Acción en curso: conserva el foco, lo dice al lector de pantalla y no vuelve a actuar. */
  busy?: boolean
  id?: string
}) {
  return (
    <button
      ref={ref}
      id={id}
      type={type}
      className={`button button--${variant}`}
      onClick={busy ? undefined : onClick}
      aria-keyshortcuts={shortcut}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      disabled={disabled}
    >
      <span>{children}</span>
      {shortcut && <kbd>{shortcut}</kbd>}
    </button>
  )
}
