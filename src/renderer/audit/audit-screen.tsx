import { useCallback, useEffect, useRef, useState } from 'react'
import type { Api } from '@shared/ipc/channels'
import type { AuditEvent } from '@shared/schemas/audit'
import { Button } from '../components/button'
import { AlertRegion } from '../components/notice'
import { call, failureText } from '../app/ipc'

const PAGE = 50

function label(event: AuditEvent): string {
  const reason = event.detail?.reason
  const rejected = event.result === 'rechazado'
  switch (event.action) {
    case 'auth.setup':
      return 'Administrador creado'
    case 'auth.login':
      return rejected ? (reason === 'locked' ? 'Entrada rechazada (en espera)' : 'Entrada rechazada (contraseña incorrecta)') : 'Entrada'
    case 'auth.lockout':
      return 'Perfil en espera tras 5 intentos fallidos'
    case 'auth.logout':
      return 'Salida'
    case 'account.password-changed':
      return rejected ? 'Cambio de contraseña rechazado' : 'Contraseña cambiada'
    case 'user.created':
      return rejected ? 'Alta de perfil rechazada (límite)' : 'Perfil creado'
    case 'user.role-changed':
      return 'Rol cambiado'
    case 'user.deactivated':
      return 'Perfil desactivado'
    case 'user.reactivated':
      return 'Perfil reactivado'
    case 'user.password-reset':
      return 'Contraseña restablecida'
    case 'access.denied':
      return 'Acceso denegado'
    case 'support.admin-reset':
      return rejected ? 'Restablecimiento de soporte rechazado' : 'Restablecimiento de soporte'
    default:
      return event.action
  }
}

const ROLE = { admin: 'administrador', empleado: 'empleado' } as Record<string, string>
const SUPPORT_REASON: Record<string, string> = {
  malformed: 'archivo dañado',
  'bad-signature': 'firma no válida',
  'other-equipment': 'de otro equipo',
  expired: 'vencido',
  'nonce-used': 'ya usado',
  'unknown-admin': 'administrador desconocido'
}
function extra(event: AuditEvent): string | null {
  const d = event.detail
  if (!d) return null
  if (event.action === 'user.role-changed') return `${ROLE[String(d.from)] ?? d.from} → ${ROLE[String(d.to)] ?? d.to}`
  if (event.action === 'access.denied') return String(d.channel)
  if (event.action === 'support.admin-reset' && event.result === 'rechazado') return SUPPORT_REASON[String(d.reason)] ?? String(d.reason)
  return null
}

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
                  <span className="r__name">{label(e)}</span>
                  <span className="r__sub">
                    Por <strong>{e.actorName}</strong>
                    {e.targetName && <> · sobre {e.targetName}</>}
                    {extra(e) && (
                      <>
                        {' '}
                        · <span className="mono">{extra(e)}</span>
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
