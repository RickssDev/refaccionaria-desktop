import type { ReactNode, Ref } from 'react'

/** Botón primario del sistema con atajo visible opcional (`<kbd>`), P21. */
export function Button({
  children,
  shortcut,
  onClick,
  ref
}: {
  children: ReactNode
  shortcut?: string
  onClick: () => void
  ref?: Ref<HTMLButtonElement>
}) {
  return (
    <button ref={ref} type="button" className="button button--primary" onClick={onClick} aria-keyshortcuts={shortcut}>
      <span>{children}</span>
      {shortcut && <kbd>{shortcut}</kbd>}
    </button>
  )
}
