import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from './button'
import { Dialog } from './dialog'

/** Pregunta antes de un cambio. `Esc` cancela; `Enter` actúa sobre el botón que abre con el foco. */
export function ConfirmDialog({
  title,
  children,
  confirm,
  cancel = 'Cancelar',
  safe,
  danger,
  onConfirm,
  onClose
}: {
  title: string
  children: ReactNode
  confirm: string
  cancel?: string
  /** Se perdería algo sin remedio: el foco empieza en cancelar. */
  safe?: boolean
  /** Confirma desactivar o eliminar: contorno en vez de la acción principal. El foco no cambia. */
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  const confirmRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const bodyId = useId()
  useEffect(() => (safe ? cancelRef : confirmRef).current?.focus(), [safe])
  return (
    <Dialog title={title} describedBy={bodyId} onClose={onClose}>
      <div id={bodyId} className="dialog__body">{children}</div>
      <div className="form-actions">
        <Button ref={cancelRef} variant={safe ? 'primary' : 'quiet'} shortcut="Esc" onClick={onClose}>
          {cancel}
        </Button>
        <Button ref={confirmRef} variant={safe || danger ? 'secondary' : 'primary'} danger={danger} shortcut={safe ? undefined : 'Enter'} onClick={onConfirm}>
          {confirm}
        </Button>
      </div>
    </Dialog>
  )
}
