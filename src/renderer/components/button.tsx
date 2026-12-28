import type { ReactNode, Ref } from 'react'

/** Botón del sistema. */
export function Button({
  children,
  onClick,
  ref,
  variant = 'primary',
  danger,
  type = 'button',
  disabled,
  busy,
  paused,
  id
}: {
  children: ReactNode
  onClick?: () => void
  ref?: Ref<HTMLButtonElement>
  variant?: 'primary' | 'secondary' | 'quiet' | 'row' | 'stock'
  /** Desactivar o eliminar: contorno y «×», nunca relleno. Se combina con cualquier `variant`. */
  danger?: boolean
  type?: 'button' | 'submit'
  disabled?: boolean
  /** Acción en curso: conserva el foco, lo dice al lector de pantalla y no vuelve a actuar. */
  busy?: boolean
  /** Espera a que termine otra acción: se ve deshabilitado, pero no pierde el foco. */
  paused?: boolean
  id?: string
}) {
  return (
    <button
      ref={ref}
      id={id}
      type={type}
      className={`button button--${variant}${danger ? ' button--danger' : ''}`}
      onClick={busy || paused ? undefined : onClick}
      aria-busy={busy || undefined}
      aria-disabled={busy || paused || undefined}
      disabled={disabled}
    >
      <span>{children}</span>
    </button>
  )
}
