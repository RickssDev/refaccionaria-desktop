import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { Api } from '@shared/ipc/channels'
import type { AuthState } from '@shared/schemas/auth'
import { EntryBar, ROLE_LABEL } from '../components/app-bar'
import { Button } from '../components/button'
import { SelectableRow } from '../components/selectable-row'
import { ArrivalStatus, StatusRegion } from '../components/notice'
import { call, failureText } from '../app/ipc'

type Profile = AuthState['profiles'][number]
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/**
 * Entrada (candidato c6, CA2, CA3): perfiles en radios (↑ ↓), el elegido se abre con su
 * contraseña; un perfil en espera queda deshabilitado con la cuenta atrás como metadato, fuera de
 * las regiones vivas (no se anuncia cada segundo).
 */
export function LoginScreen({
  api,
  profiles,
  receivedAt,
  notice,
  onDone
}: {
  api: Api
  profiles: Profile[]
  receivedAt: number
  /** Lo que acaba de pasar, p. ej. un respaldo restaurado (005 CA8). */
  notice?: string
  onDone: () => void
}) {
  // Las esperas llegan del main en segundos; con la hora en que llegó la lista se convierten en
  // una hora límite local. La pantalla no se vuelve a montar al actualizarse (R4): conserva la
  // región de estado, el perfil elegido, lo escrito y el foco.
  const deadlines = useMemo<Record<string, number>>(
    () => Object.fromEntries(profiles.filter((p) => p.waitSeconds != null).map((p) => [p.id, receivedAt + p.waitSeconds! * 1000])),
    [profiles, receivedAt]
  )
  const [now, setNow] = useState(() => Date.now())
  const waitOf = (p: Profile) => {
    const until = deadlines[p.id]
    return until && until > now ? Math.ceil((until - now) / 1000) : null
  }
  const firstAvailable = (list: Profile[]) => list.find((p) => p.waitSeconds == null)?.id ?? list[0]?.id
  const [selected, setSelected] = useState<string | undefined>(() => firstAvailable(profiles))
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  // Radio que debe recibir el foco: al montar, cuando el elegido queda en espera y cuando vuelve a
  // estar disponible (con todos en espera el radio deshabilitado no puede tener el foco, R32).
  const [focusTarget, setFocusTarget] = useState(() => ({ id: selected }))
  const [synced, setSynced] = useState(profiles)
  if (synced !== profiles) {
    setSynced(profiles)
    const current = profiles.find((p) => p.id === selected)
    if (!current || current.waitSeconds != null) {
      const next = firstAvailable(profiles)
      setSelected(next)
      setPassword('')
      setError('')
      setFocusTarget({ id: next })
    } else if (synced.find((p) => p.id === selected)?.waitSeconds != null) {
      setFocusTarget({ id: selected })
    }
  }
  const [busy, setBusy] = useState(false)
  const passwordRef = useRef<HTMLInputElement>(null)

  const waiting = Object.values(deadlines).some((until) => until > now)
  const waitingNames = profiles.filter((p) => waitOf(p) != null).map((p) => p.name)
  useEffect(() => {
    if (!waiting) return
    const timer = window.setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (Object.values(deadlines).some((until) => until <= t && until > t - 1000)) onDone()
    }, 1000)
    return () => window.clearInterval(timer)
  }, [waiting, deadlines, onDone])

  useEffect(() => {
    if (focusTarget.id) document.getElementById(`perfil-${focusTarget.id}`)?.focus()
  }, [focusTarget])

  function choose(id: string) {
    setSelected(id)
    setPassword('')
    setError('')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!selected || busy) return
    setBusy(true)
    setError('')
    const result = await call(api.login({ userId: selected, password }))
    setBusy(false)
    if (!result?.ok) return setError(failureText(result))
    if (result.data.status === 'ok') return onDone()
    setPassword('')
    if (result.data.status === 'locked') {
      setError('')
      return onDone()
    }
    setError('Contraseña incorrecta')
    passwordRef.current?.focus()
  }

  return (
    <div className="app">
      <EntryBar />
      <main className="page">
        <form className="nota" onSubmit={submit} noValidate>
          <div className="nota__head">
            <h1>¿Quién atiende?</h1>
          </div>
          <div className="nota__sub small muted">
            <span>Elige tu perfil y escribe tu contraseña.</span>
            <span>
              <kbd>↑</kbd> <kbd>↓</kbd> elegir
            </span>
          </div>
          {notice && <ArrivalStatus>{notice}</ArrivalStatus>}
          <fieldset className="choices-group">
            <legend className="sr-only">Elige tu perfil</legend>
            <ul className="r-list">
              {profiles.map((p) => {
                const wait = waitOf(p)
                return (
                  <SelectableRow
                    key={p.id}
                    id={`perfil-${p.id}`}
                    group="perfil"
                    name={p.name}
                    checked={selected === p.id}
                    disabled={wait != null}
                    onSelect={() => choose(p.id)}
                    meta={
                      wait != null ? (
                        <>
                          {ROLE_LABEL[p.role]} ·{' '}
                          <strong className="wait">
                            En espera <span className="mono">{clock(wait)}</span>
                          </strong>{' '}
                          · tras 5 intentos fallidos
                        </>
                      ) : (
                        ROLE_LABEL[p.role]
                      )
                    }
                  >
                    <div className="pw-row">
                      <div className="field">
                        <label htmlFor="contrasena">Contraseña</label>
                        <input
                          ref={passwordRef}
                          id="contrasena"
                          type="password"
                          value={password}
                          autoComplete="off"
                          aria-invalid={error ? true : undefined}
                          aria-describedby="contrasena-error"
                          onChange={(e) => setPassword(e.target.value)}
                        />
                      </div>
                      <Button type="submit" shortcut="Enter" disabled={busy}>
                        Entrar
                      </Button>
                    </div>
                    <p id="contrasena-error" className="field__error" role="alert">
                      {error}
                    </p>
                  </SelectableRow>
                )
              })}
            </ul>
          </fieldset>
          <div className="nota__foot small muted">
            <p>¿Olvidaste tu contraseña? Pide al administrador que la restablezca.</p>
          </div>
          {/* Un aviso fijo por perfil en espera: la cuenta atrás va fuera de las regiones vivas. */}
          <div className="sr-only">
            <StatusRegion tone="info">{waitingNames.length > 0 ? `En espera tras 5 intentos fallidos: ${waitingNames.join(', ')}.` : undefined}</StatusRegion>
          </div>
        </form>
      </main>
    </div>
  )
}
