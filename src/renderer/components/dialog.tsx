import { useEffect, useId, useRef, type ReactNode } from 'react'

/**
 * Diálogo modal del sistema: `<dialog>` con `showModal()` (foco atrapado y fondo inerte), `Esc`
 * cierra y el foco vuelve a donde estaba al abrir.
 */
export function Dialog({ title, describedBy, onClose, children }: { title: string; /** Id del texto que se lee al abrir, además del título. */ describedBy?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
      previous?.focus()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  )
}
