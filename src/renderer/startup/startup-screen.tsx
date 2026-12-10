import { useEffect, useRef, useState } from 'react'
import type { Api } from '@shared/ipc/channels'
import type { AppStatus } from '@shared/schemas/app-status'
import { Button } from '../components/button'
import { Monogram } from '../components/monogram'
import { Notice } from '../components/notice'
import { Sheet } from '../components/sheet'

/** Pantalla provisional de la spec 001 (docs/specs/001-proyecto-base/design.md): preparando, lista o error. */
/** Fallo al pedir el estado: el main respondió un error (con su código) o la llamada se rechazó. */
interface StartFailure {
  operationId: string | undefined
}

export function StartupScreen({ api }: { api: Api }) {
  const [status, setStatus] = useState<AppStatus | null>(null)
  const [failure, setFailure] = useState<StartFailure | null>(null)

  useEffect(() => {
    let active = true
    api.getStatus().then(
      (result) => {
        if (!active) return
        if (result.ok) setStatus(result.data)
        else setFailure({ operationId: result.error.operationId })
      },
      () => {
        if (active) setFailure({ operationId: undefined })
      }
    )
    return () => {
      active = false
    }
  }, [api])

  return (
    <main className="screen">
      <Sheet
        header={
          <>
            <h1 className="brand">
              <Monogram />
              Refaccionaria
            </h1>
            {status && (
              <p className="version">
                Versión <span className="mono">{status.version}</span>
              </p>
            )}
          </>
        }
      >
        {status === null && failure === null && <Notice tone="info">Preparando la información…</Notice>}
        {failure && <StartFailed operationId={failure.operationId} onClose={() => void api.quit()} />}
        {status?.state === 'ready' && (
          <Notice tone="success">
            Base lista · esquema <span className="mono">{status.schemaVersion}</span>
          </Notice>
        )}
        {status?.state === 'migration-failed' && <UpdateFailed backupDir={status.backupDir} onClose={() => void api.quit()} />}
      </Sheet>
    </main>
  )
}

/** Foco inicial en «Cerrar Refaccionaria» y `Esc` cierra (design.md → Accesibilidad). */
function useCloseWithEscape(onClose: () => void) {
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeButton.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return closeButton
}

/** El main no pudo dar el estado: no se puede operar; se muestra el código para soporte. */
function StartFailed({ operationId, onClose }: { operationId: string | undefined; onClose: () => void }) {
  const closeButton = useCloseWithEscape(onClose)
  return (
    <Notice tone="error" title="No se pudo iniciar Refaccionaria">
      <p>Cierra el programa y vuelve a abrirlo. Si se repite, comunícate con soporte.</p>
      {operationId && (
        <p>
          Código: <span className="mono">{operationId}</span>
        </p>
      )}
      <Button ref={closeButton} shortcut="Esc" onClick={onClose}>
        Cerrar Refaccionaria
      </Button>
    </Notice>
  )
}

/** CA5: la base no cambió, dónde está el respaldo (si existe) y una sola acción: cerrar (Esc). */
function UpdateFailed({ backupDir, onClose }: { backupDir: string | undefined; onClose: () => void }) {
  const closeButton = useCloseWithEscape(onClose)

  return (
    <Notice tone="error" title="No se pudo actualizar la información">
      {backupDir ? (
        <>
          <p>Tus datos no se modificaron. Hay un respaldo en:</p>
          <code className="mono notice__path">{backupDir}</code>
          <p>Comunícate con soporte antes de volver a abrir el programa.</p>
        </>
      ) : (
        <>
          <p>Tus datos no se modificaron.</p>
          <p>No se pudo crear un respaldo. No uses el programa y comunícate con soporte.</p>
        </>
      )}
      <Button ref={closeButton} shortcut="Esc" onClick={onClose}>
        Cerrar Refaccionaria
      </Button>
    </Notice>
  )
}
