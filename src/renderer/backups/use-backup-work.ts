import { useCallback, useMemo, useRef, useState } from 'react'
import type { Api } from '@shared/ipc/channels'
import type { BackupOverview, OpenBackupInput } from '@shared/schemas/backups'
import { call, failureText } from '../app/ipc'
import { BUSY_TEXT, copiedText, copyFailedText, rejectedText } from './backup-text'
import type { OpenedBackup } from './restore-screen'

export type Working = 'copy' | 'list' | 'file'

/**
 * Lo que está en curso en «Respaldos» y su último resultado. Vive en el marco: una copia sigue
 * aunque se cambie de sección, y al volver se ve que sigue o cómo terminó (005 CA4, CA5).
 */
export function useBackupWork(api: Api) {
  const [overview, setOverview] = useState<BackupOverview | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [working, setWorking] = useState<Working | null>(null)
  const [result, setResult] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null)
  const [alert, setAlert] = useState('')
  /** Renglón elegido; sigue elegido al volver si es el que se está comprobando. */
  const [selected, setSelected] = useState<string>()
  const [opened, setOpened] = useState<{ backup: OpenedBackup; input: OpenBackupInput } | null>(null)
  const running = useRef<Working | null>(null)
  const away = useRef(true)
  const current = useRef<string | null>(null)

  /** `quiet`: la consulta de cada minuto no molesta si falla; se queda lo que ya se ve. */
  const load = useCallback(
    async (quiet = false) => {
      const loaded = await call(api.getBackups())
      if (!loaded?.ok) return quiet ? undefined : setAlert(failureText(loaded))
      setNow(Date.now())
      setOverview(loaded.data)
    },
    [api]
  )

  /** Una sola a la vez; mientras tanto, los demás botones y atajos no hacen nada. */
  const run = useCallback(async (what: Working, work: () => Promise<void>) => {
    if (running.current) return
    running.current = what
    setWorking(what)
    setResult(null)
    setAlert('')
    try {
      await work()
    } finally {
      running.current = null
      setWorking(null)
    }
  }, [])

  const copy = useCallback(
    () =>
      run('copy', async () => {
        const copied = await call(api.copyToUsb())
        await load()
        if (!copied?.ok) return setAlert(failureText(copied))
        const { data } = copied
        if (data.status === 'busy') return setAlert(BUSY_TEXT)
        if (data.status === 'failed') return setAlert(copyFailedText(data.reason))
        if (data.status === 'ok') setResult({ tone: data.counts === 'yes' ? 'success' : 'warning', text: copiedText(data) })
      }),
    [api, load, run]
  )

  const discard = useCallback(() => {
    if (current.current) void call(api.discardBackup({ token: current.current }))
    current.current = null
    setOpened(null)
  }, [api])

  const open = useCallback(
    (input: OpenBackupInput) =>
      run(input.from, async () => {
        const answer = await call(api.openBackup(input))
        if (!answer?.ok) return setAlert(failureText(answer))
        const { data } = answer
        if (data.status === 'busy') return setAlert(BUSY_TEXT)
        if (data.status === 'rejected') return setAlert(rejectedText(data.reason))
        if (data.status !== 'ready') return
        current.current = data.token
        if (away.current) {
          setSelected(undefined)
          return discard()
        }
        setOpened({ backup: data, input })
      }),
    [api, discard, run]
  )

  /** Ya no sirve (falló o venció): se vuelve a la lista con el motivo. */
  const giveUp = useCallback((problem: string) => {
    current.current = null
    setAlert(problem)
    setOpened(null)
  }, [])

  const enter = useCallback(() => {
    away.current = false
  }, [])
  /** Al pasar a otra sección (no al cerrar sesión: el main ya lo descarta), el respaldo abierto se descarta y un resultado ya visto no reaparece. */
  const leave = useCallback(() => {
    away.current = true
    discard()
    if (running.current !== 'list') setSelected(undefined)
    if (running.current) return
    setResult(null)
    setAlert('')
  }, [discard])

  /** Mientras se comprueba uno, el elegido no cambia: su botón es el que dice que está en curso. */
  const choose = useCallback((file: string) => {
    if (running.current !== 'list') setSelected(file)
  }, [])

  return useMemo(
    () => ({ selected, choose, overview, now, working, result, alert, opened, load, copy, open, discard, giveUp, enter, leave }),
    [selected, choose, overview, now, working, result, alert, opened, load, copy, open, discard, giveUp, enter, leave]
  )
}
export type BackupWork = ReturnType<typeof useBackupWork>
