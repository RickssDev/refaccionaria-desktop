import { useEffect, useRef, useState } from 'react'
import type { Api } from '@shared/ipc/channels'
import type { AppStatus } from '@shared/schemas/app-status'
import { Button } from '../components/button'
import { Monogram } from '../components/monogram'
import { Notice } from '../components/notice'
import { Sheet } from '../components/sheet'

/** Pantalla provisional de la spec 001 (docs/specs/001-proyecto-base/design.md): preparando, lista o error. */
export function StartupScreen({ api }: { api: Api }) {
  const [status, setStatus] = useState<AppStatus | null>(null)

  useEffect(() => {
    let active = true
    void api.getStatus().then((result) => {
      if (active && result.ok) setStatus(result.data)
    })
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
        {status === null && <Notice tone="info">Preparando la información…</Notice>}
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

/** CA5: la base no cambió, dónde está el respaldo y una sola acción: cerrar (Esc). */
function UpdateFailed({ backupDir, onClose }: { backupDir: string | undefined; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeButton.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <Notice tone="error" title="No se pudo actualizar la información">
      <p>Tus datos no se modificaron. Hay un respaldo en:</p>
      <code className="mono notice__path">{backupDir}</code>
      <p>Comunícate con soporte antes de volver a abrir el programa.</p>
      <Button ref={closeButton} shortcut="Esc" onClick={onClose}>
        Cerrar Refaccionaria
      </Button>
    </Notice>
  )
}
