import { useCallback, useEffect, useRef, useState } from 'react'
import type { Api } from '@shared/ipc/channels'
import type { AuditEvent } from '@shared/schemas/audit'
import { Button } from '../components/button'
import { AlertRegion } from '../components/notice'
import { call, failureText } from '../app/ipc'
import { eventExtra, eventLabel } from './audit-text'

const PAGE = 50

const when = new Intl.DateTimeFormat('es-MX', { dateStyle: 'short', timeStyle: 'medium' })

/** Bitácora (CA14): del más reciente al más antiguo, solo administradores. */
export function AuditScreen({ api }: { api: Api }) {
  const [events, setEvents] = useState<AuditEvent[] | null>(null)
  const [next, setNext] = useState<string | null>(null)
  const [alert, setAlert] = useState('')

  const load = useCallback(
    async (before?: string) => {
      const result = await call(api.listAudit(before ? { before, limit: PAGE } : { limit: PAGE }))
      if (!result?.ok) return setAlert(failureText(result))
      setEvents((current) => (before ? [...(current ?? []), ...result.data.events] : result.data.events))
      setNext(result.data.next)
    },
    [api]
  )
  useEffect(() => {
    void Promise.resolve().then(() => load())
  }, [load])
  // Al entrar a la sección el foco va al título (R5).
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => titleRef.current?.focus(), [])

  return (
    <section className="nota" aria-labelledby="bitacora-titulo" aria-busy={events === null || undefined}>
      <div className="nota__head">
        <h1 id="bitacora-titulo" ref={titleRef} tabIndex={-1}>
          Bitácora
        </h1>
      </div>
      <div className="nota__sub small muted">
        <span>Quién hizo qué, del más reciente al más antiguo.</span>
      </div>
      {events && events.length === 0 && <p className="nota__body muted">Aún no hay eventos.</p>}
      {events && events.length > 0 && (
        <ul className="r-list">
          {events.map((e) => (
            <li key={e.id} className="r">
              <div className="r__line audit-line">
                <span className="mono small">{when.format(new Date(e.occurredAt))}</span>
                <span>
                  <span className="r__name">{eventLabel(e)}</span>
                  <span className="r__sub">
                    Por <strong>{e.actorName}</strong>
                    {e.targetName && <> · sobre {e.targetName}</>}
                    {eventExtra(e) && (
                      <>
                        {' '}
                        · <span className="mono">{eventExtra(e)}</span>
                      </>
                    )}
                  </span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {next && (
        <div className="nota__foot">
          <Button variant="secondary" onClick={() => void load(next)}>
            Cargar más
          </Button>
        </div>
      )}
      <AlertRegion>{alert || undefined}</AlertRegion>
    </section>
  )
}
