import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Api } from '@shared/ipc/channels'
import type { AuthState } from '@shared/schemas/auth'
import { AppBar } from '../components/app-bar'
import { Button } from '../components/button'
import { Field } from '../components/field'
import { AlertRegion } from '../components/notice'
import { useShortcuts } from '../components/use-shortcuts'
import { call, failureText } from '../app/ipc'

type Fields = Partial<Record<'password' | 'confirmation', string>>

/** Contraseña temporal (CA6, TM3): sin navegación; solo guardar una nueva o salir. */
export function NewPasswordScreen({
  api,
  session,
  onDone,
  onLogout
}: {
  api: Api
  session: NonNullable<AuthState['session']>
  onDone: () => void
  onLogout: () => void
}) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [fields, setFields] = useState<Fields>({})
  const [failure, setFailure] = useState('')
  const passwordRef = useRef<HTMLInputElement>(null)
  const confirmationRef = useRef<HTMLInputElement>(null)
  useEffect(() => passwordRef.current?.focus(), [])
  useShortcuts({ 'Ctrl+Q': onLogout })

  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  /** Ignora el segundo envío mientras hay uno en curso (doble Enter, R3). */
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    try {
      await send()
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function send() {
    const result = await call(api.changePassword({ password, confirmation }))
    if (!result?.ok) return setFailure(failureText(result))
    if (result.data.status === 'ok') return onDone()
    const problems = (result.data.status === 'invalid' ? result.data.fields : {}) as Fields
    setFields(problems)
    const first = (['password', 'confirmation'] as const).find((key) => problems[key])
    if (first) ({ password: passwordRef, confirmation: confirmationRef })[first].current?.focus()
  }

  return (
    <div className="app">
      <AppBar name={session.name} role={session.role} pending onNavigate={() => undefined} onLogout={onLogout} />
      <main className="page">
        <form className="nota" onSubmit={submit} noValidate>
          <div className="nota__head">
            <h1>Contraseña nueva</h1>
          </div>
          <div className="nota__sub small muted">
            <span>Tu contraseña es temporal. Escribe una nueva para seguir.</span>
          </div>
          <div className="nota__body">
            <Field label="Contraseña nueva" value={password} onChange={setPassword} error={fields.password} inputRef={passwordRef} hint="Al menos 8 caracteres, distinta de tu nombre." />
            <Field label="Confirmación" value={confirmation} onChange={setConfirmation} error={fields.confirmation} inputRef={confirmationRef} />
            <AlertRegion>{failure || undefined}</AlertRegion>
            <div className="form-actions">
              <Button type="submit" shortcut="Enter" disabled={busy}>
                Guardar y seguir
              </Button>
            </div>
          </div>
        </form>
      </main>
    </div>
  )
}
