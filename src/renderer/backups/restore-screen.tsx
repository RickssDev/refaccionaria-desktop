import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import type { IpcResult } from '@shared/ipc/channels'
import type { OpenBackupResult, SetupRestoreResult } from '@shared/schemas/backups'
import { call, failureText } from '../app/ipc'
import { Button } from '../components/button'
import { Field } from '../components/field'
import { AlertRegion } from '../components/notice'
import { useSingleRun } from '../components/use-single-run'
import { BUSY_TEXT, restoreFailedText, timeText, titleDay, weekdayText } from './backup-text'

type Ready = Extract<OpenBackupResult, { status: 'ready' }>
/** Sin `now` es una PC nueva: no hay nada que comparar ni que perder. */
export type OpenedBackup = Omit<Ready, 'now' | 'status'> & { now?: Ready['now'] }

const ROWS = [
  ['products', 'Productos'],
  ['users', 'Perfiles'],
  ['sales', 'Ventas']
] as const
const TITLE: Record<Ready['kind'], string> = {
  daily: 'Respaldo diario',
  update: 'Respaldo de antes de actualizar,',
  'before-restore': 'Respaldo de antes de restaurar,',
  support: 'Respaldo de antes de un restablecimiento de soporte,',
  usb: 'Copia en USB',
  other: 'Respaldo'
}
const count = new Intl.NumberFormat('es-MX')
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** Confirmar una restauración (005 CA7, CA10, candidato c2): qué trae, qué se pierde y la contraseña. */
export function RestoreScreen({
  backup,
  openNote,
  onRestore,
  onRestoring,
  onRestored,
  onFailed,
  onExpired,
  onNotAllowed,
  onCancel
}: {
  backup: OpenedBackup
  /** Hay una nota sin cobrar en el mostrador (008 CA8). */
  openNote?: boolean
  onRestore: (password: string, name: string) => Promise<IpcResult<SetupRestoreResult>>
  onRestoring: (restoring: boolean) => void
  onRestored: () => void
  /** Falló desde el respaldo previo: hay que volver a elegir el respaldo. */
  onFailed: (problem: string) => void
  onExpired: () => void
  /** PC nueva en la que ya se creó un perfil: restaurar ya no es posible (CA10). */
  onNotAllowed?: () => void
  onCancel: () => void
}) {
  const newEquipment = !backup.now
  const [now, setNow] = useState(() => Date.now())
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [alert, setAlert] = useState('')
  /** Hora en que termina la espera tras 5 fallos. */
  const [until, setUntil] = useState(0)
  const { busy, run } = useSingleRun()
  const nameRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const wait = Math.max(0, Math.ceil((until - now) / 1000))
  const waiting = wait > 0

  useLayoutEffect(() => (newEquipment ? nameRef : passwordRef).current?.focus(), [newEquipment])
  useEffect(() => {
    if (!waiting) return
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current < until) return
      setError('')
      passwordRef.current?.focus()
    }, 1000)
    return () => window.clearInterval(timer)
  }, [waiting, until])

  const restore = () =>
    run(async () => {
      setError('')
      setAlert('')
      onRestoring(true)
      const result = await call(onRestore(password, name))
      onRestoring(false)
      if (!result?.ok) return setAlert(failureText(result))
      const { data } = result
      switch (data.status) {
        case 'ok':
          return onRestored()
        case 'not-allowed':
          return onNotAllowed?.()
        case 'failed':
          return onFailed(restoreFailedText(data.reason))
        case 'expired':
          return onExpired()
        case 'busy':
          return setAlert(BUSY_TEXT)
        case 'locked':
          setPassword('')
          setNow(Date.now())
          setUntil(Date.now() + data.waitSeconds * 1000)
          passwordRef.current?.focus()
          return setError('Demasiados intentos. Escríbela otra vez cuando termine la espera.')
        case 'wrong-password':
          setPassword('')
          setError(newEquipment ? 'El nombre o la contraseña no son de un administrador de ese respaldo.' : 'Contraseña incorrecta')
          passwordRef.current?.focus()
      }
    })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!waiting) void restore()
  }

  const { at, kind, brings } = backup
  const day = `${weekdayText(at)} ${titleDay(at, now)}`
  return (
    <form className="nota bk bk--restore" aria-labelledby="restaurar-titulo" onSubmit={submit} noValidate>
      <div className="nota__head">
        <div>
          <h1 id="restaurar-titulo">Volver al {titleDay(at, now)}</h1>
          <p className="muted">
            {TITLE[kind]} del {weekdayText(at)}, <span className="mono">{timeText(at)}</span>
          </p>
        </div>
      </div>
      <p role="status" className="sr-only">
        {busy ? 'Restaurando…' : ''}
      </p>
      <AlertRegion>{alert || undefined}</AlertRegion>
      <div className="rs">
        <div className="rs__col">
          <table className="cmp">
            <thead>
              <tr>
                <th scope="col">Qué trae</th>
                {backup.now && <th scope="col">Hoy hay</th>}
                <th scope="col">Quedarán</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([key, label]) => (
                <tr key={key}>
                  <th scope="row">{label}</th>
                  {backup.now && <td className="mono">{count.format(backup.now[key])}</td>}
                  <td className="mono">{count.format(brings[key])}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!newEquipment && (
            <div className="warn" id="restaurar-se-pierde">
              <p>
                <strong>
                  Se perderá todo lo hecho después del {day} a las <span className="mono">{timeText(at)}</span>:
                </strong>{' '}
                ventas, cancelaciones, devoluciones, gastos, otros ingresos, productos, existencias y perfiles. La bitácora se conserva completa.
              </p>
              {openNote && <p>También se pierde la nota sin cobrar que está en el mostrador.</p>}
            </div>
          )}
        </div>
        <div className="rs__col">
          <h2>Antes de seguir</h2>
          {newEquipment ? (
            <p>Escribe el nombre y la contraseña de un administrador, como eran ese día. Al terminar entrarás con ellos.</p>
          ) : (
            <>
              <p>Primero se guarda un respaldo de cómo está todo ahora, por si quieres regresar.</p>
              <p>Al terminar se cierra la sesión. Entrarás con la contraseña que tenías ese día.</p>
            </>
          )}
          {newEquipment && <Field label="Nombre" type="text" value={name} onChange={setName} inputRef={nameRef} readOnly={busy} />}
          <Field label={newEquipment ? 'Contraseña' : 'Tu contraseña de ahora'} value={password} onChange={setPassword} error={error} inputRef={passwordRef} readOnly={busy || waiting} describedBy={newEquipment ? undefined : 'restaurar-se-pierde'} />
          {waiting && (
            <p>
              <strong className="wait">
                En espera <span className="mono">{clock(wait)}</span>
              </strong>
            </p>
          )}
        </div>
      </div>
      <div className="end">
        <Button variant="quiet" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" busy={busy} disabled={waiting}>
          {busy ? 'Restaurando…' : 'Restaurar'}
        </Button>
      </div>
    </form>
  )
}
