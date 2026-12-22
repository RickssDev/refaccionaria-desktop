import type { ReactNode, Ref } from 'react'

/** Botón del sistema con atajo visible opcional (`<kbd>`), P21. */
export function Button({
  children,
  shortcut,
  onClick,
  ref,
  variant = 'primary',
  type = 'button',
  disabled
}: {
  children: ReactNode
  shortcut?: string
  onClick?: () => void
  ref?: Ref<HTMLButtonElement>
  variant?: 'primary' | 'secondary' | 'quiet' | 'row' | 'stock'
  type?: 'button' | 'submit'
  disabled?: boolean
}) {
  return (
    <button ref={ref} type={type} className={`button button--${variant}`} onClick={onClick} aria-keyshortcuts={shortcut} disabled={disabled}>
      <span>{children}</span>
      {shortcut && <kbd>{shortcut}</kbd>}
    </button>
  )
}
