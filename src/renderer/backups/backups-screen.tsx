import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Api } from '@shared/ipc/channels'
import type { OpenBackupInput } from '@shared/schemas/backups'
import { Button } from '../components/button'
import { ArrivalAlert, ArrivalStatus } from '../components/notice'
import { useShortcuts } from '../components/use-shortcuts'
import { agoText, dailyFailedText, dayText, EXPIRED_TEXT, isAhead, KIND_NAME, sizeText, timeText, titleDay, weekdayText } from './backup-text'
import { RestoreScreen } from './restore-screen'
import type { BackupWork } from './use-backup-work'

const REFRESH_MS = 60_000
const FILE_BUTTON = 'respaldo-desde-archivo'
const rowId = (file: string) => `respaldo-${file}`
const originOf = (input: OpenBackupInput) => (input.from === 'list' ? rowId(input.file) : FILE_BUTTON)

/**
 * Respaldos (005, candidato c2): cuándo fue la última copia en USB, hacer otra, y los respaldos de
 * esta PC, del más reciente al más antiguo. Restaurar abre su propia pantalla.
 */
export function BackupsScreen({
  api,
  work,
  onRestoring,
  onRestored
}: {
  api: Api
  work: BackupWork
  /** El marco no responde mientras se restaura (CA8). */
  onRestoring: (restoring: boolean) => void
  onRestored: (at: number) => void
}) {
  const { overview, now, working, result, alert, opened, load, copy, open, enter } = work
  const [selected, setSelected] = useState<string>()
  /** A dónde va el foco con el siguiente dibujo de esta pantalla. */
  const focus = useRef<string | null>('respaldos-titulo')

  useEffect(enter, [enter])
  // Al entrar y cada minuto: el diario, la hora y la copia vencida cambian con la pantalla abierta.
  useEffect(() => {
    if (opened || working) return
    void Promise.resolve().then(() => load())
    const timer = window.setInterval(() => void load(true), REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [load, opened, working])
  useLayoutEffect(() => {
    if (opened || focus.current === null) return
    document.getElementById(focus.current)?.focus()
    focus.current = null
  }, [opened])

  const openFile = () => void open({ from: 'file' })
  /** Mientras se comprueba uno, el elegido no cambia: su botón es el que dice que está en curso. */
  const choose = (file: string) => {
    if (working !== 'list') setSelected(file)
  }

  useShortcuts(
    {
      'Ctrl+U': () => void copy(),
      'Alt+R': selected === undefined ? undefined : () => void open({ from: 'list', file: selected }),
      'Alt+A': openFile
    },
    !opened
  )

  if (opened) {
    const { backup, input } = opened
    /** Vuelve al mismo renglón o botón desde el que se abrió. */
    const back = (close: () => void) => {
      focus.current = originOf(input)
      close()
    }
    return (
      <RestoreScreen
        backup={backup}
        onRestore={(password) => api.restoreBackup({ token: backup.token, password })}
        onRestoring={onRestoring}
        onRestored={() => onRestored(backup.at)}
        onFailed={(problem) => back(() => work.giveUp(problem))}
        onExpired={() => back(() => work.giveUp(EXPIRED_TEXT))}
        onCancel={() => back(work.discard)}
      />
    )
  }

  const usb = overview?.usb ?? null
  return (
    <section className="nota bk" aria-labelledby="respaldos-titulo" aria-busy={overview === null || undefined}>
      <div className="nota__head">
        <h1 id="respaldos-titulo" tabIndex={-1}>
          Respaldos
        </h1>
      </div>
      <p role="status" className="sr-only">
        {working === 'copy' ? 'Copiando…' : working ? 'Comprobando el respaldo…' : ''}
      </p>
      <ArrivalStatus tone={result?.tone}>{result?.text}</ArrivalStatus>
      <ArrivalAlert>{alert || undefined}</ArrivalAlert>
      {overview && (
        <>
          <div className="usb">
            <div className="usb__last">
              <h2>Última copia en USB</h2>
              <p className="usb__when">{usb && isAhead(usb.at, now) ? 'Fecha por revisar' : agoText(usb?.at ?? null, now)}</p>
              {usb && (
                <p>
                  El {weekdayText(usb.at)} {titleDay(usb.at, now)}, por {usb.by}
                </p>
              )}
              {usb && !overview.due ? (
                <p className="usb__ok">Al día</p>
              ) : (
                <p className="usb__due">{usb ? 'Ya toca otra copia: si esta PC se descompone, lo que hay en ella se pierde.' : 'Haz la primera: si esta PC se descompone, lo que hay en ella se pierde.'}</p>
              )}
              {overview.today ? (
                <p>
                  En esta PC: el respaldo de hoy está hecho, <span className="mono">{timeText(overview.today.at)}</span>
                </p>
              ) : (
                <p className={overview.dailyFailure ? 'usb__due' : undefined}>{overview.dailyFailure ? dailyFailedText(overview.dailyFailure) : 'En esta PC: el respaldo de hoy todavía no está hecho.'}</p>
              )}
            </div>
            <div className="usb__do">
              <Button shortcut="Ctrl+U" busy={working === 'copy'} paused={working !== null && working !== 'copy'} onClick={() => void copy()}>
                {working === 'copy' ? 'Copiando…' : 'Copiar a USB'}
              </Button>
              <p>
                La copia <strong>no va cifrada</strong>: quien tenga la USB puede leer todo.
              </p>
              <p className="small muted">Guárdala bajo llave. En esta PC, usa contraseña de Windows y cifrado del disco.</p>
            </div>
          </div>
          <div className="sec">
            <h2>Guardados en esta PC</h2>
            <span className="small muted">Uno al día; se guardan los últimos 30</span>
          </div>
          {overview.items.length === 0 ? (
            <p className="b-empty">Aún no hay respaldos</p>
          ) : (
            <fieldset className="choices-group">
              <legend className="sr-only">Elige un respaldo</legend>
              <div className="b-cols" aria-hidden="true">
                <span>Fecha</span>
                <span>Tipo</span>
                <span>Tamaño</span>
              </div>
              <ul className="r-list">
                {overview.items.map((item) => {
                  const id = rowId(item.file)
                  const checked = item.file === selected
                  return (
                    <li key={item.file} className={checked ? 'b b--open' : 'b'}>
                      <div className="p__line">
                        <input
                          type="radio"
                          name="respaldo"
                          id={id}
                          className="p__radio"
                          checked={checked}
                          aria-labelledby={`${id}-fecha`}
                          aria-describedby={`${id}-datos`}
                          onChange={() => choose(item.file)}
                          onFocus={() => choose(item.file)}
                        />
                        <div className="b__data">
                          <span className="b__day" id={`${id}-fecha`}>
                            {dayText(item.at, now)} · <span className="mono">{timeText(item.at)}</span>
                          </span>
                          <span className="b__facts" id={`${id}-datos`}>
                            <span className="muted">{KIND_NAME[item.kind]}</span> <span className="mono">{sizeText(item.bytes)}</span>
                          </span>
                        </div>
                      </div>
                      {checked && (
                        <div className="b__body">
                          <Button variant="row" shortcut="Alt+R" busy={working === 'list'} paused={working !== null && working !== 'list'} onClick={() => void open({ from: 'list', file: item.file })}>
                            {working === 'list' ? 'Comprobando el respaldo…' : 'Restaurar este respaldo'}
                          </Button>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </fieldset>
          )}
          <div className="more">
            <span className="small muted">
              {overview.items.length > 0 && (
                <>
                  <kbd>↑</kbd> <kbd>↓</kbd> elegir
                </>
              )}
            </span>
            <Button id={FILE_BUTTON} variant="quiet" shortcut="Alt+A" busy={working === 'file'} paused={working !== null && working !== 'file'} onClick={openFile}>
              {working === 'file' ? 'Comprobando el respaldo…' : 'Restaurar desde un archivo'}
            </Button>
          </div>
        </>
      )}
    </section>
  )
}
