import { useEffect, useState } from 'react'
import type { Api } from '@shared/ipc/channels'
import { call } from '../app/ipc'
import { Button } from '../components/button'
import { StatusRegion } from '../components/notice'
import { noticeText } from './backup-text'

const REFRESH_MS = 60_000

/**
 * Aviso del catálogo para el administrador (005 CA2, CA6): copia en USB vencida o respaldo diario
 * fallido. No impide trabajar; si no se puede consultar, no molesta: «Respaldos» sí lo dice.
 */
export function BackupNotice({ texts, onOpen }: { texts: string[]; onOpen: () => void }) {
  return (
    <div className={texts.length > 0 ? 'backup-notice' : undefined}>
      <StatusRegion tone="warning">
        {texts.length > 0 && (
          <span className="backup-notice__line">
            <span>{texts.join(' ')}</span>
            <Button variant="row" shortcut="Alt+P" onClick={onOpen}>
              Ir a Respaldos
            </Button>
          </span>
        )}
      </StatusRegion>
    </div>
  )
}

/** `null` mientras no se sabe si hay aviso: la lista espera para no saltar cuando aparece. */
export function useBackupNotice(api: Api, enabled: boolean): string[] | null {
  const [texts, setTexts] = useState<string[] | null>(null)
  useEffect(() => {
    if (!enabled) return
    let current = true
    const load = async () => {
      const result = await call(api.getBackups())
      if (current) setTexts((before) => (result?.ok ? noticeText(result.data, Date.now()) : (before ?? [])))
    }
    void Promise.resolve().then(load)
    // El respaldo diario puede fallar, o vencerse la copia, con el catálogo abierto.
    const timer = window.setInterval(() => void load(), REFRESH_MS)
    return () => {
      current = false
      window.clearInterval(timer)
    }
  }, [api, enabled])
  return enabled ? texts : []
}
