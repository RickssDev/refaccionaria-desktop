import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import type { Api } from '@shared/ipc/channels'
import { BUSY_TEXT, EXPIRED_TEXT, rejectedText } from '../backups/backup-text'
import { RestoreScreen, type OpenedBackup } from '../backups/restore-screen'
import { EntryBar } from '../components/app-bar'
import { Button } from '../components/button'
import { Field } from '../components/field'
import { AlertRegion, ArrivalAlert } from '../components/notice'
import { useShortcuts } from '../components/use-shortcuts'
import { call, failureText } from '../app/ipc'

type Fields = Partial<Record<'name' | 'password' | 'confirmation', string>>

/** Primer arranque (CA1): crear el perfil de administrador y entrar, o traer un respaldo de otra PC (005 CA10). */
export function SetupAdminScreen({ api, onDone, onRestored }: { api: Api; onDone: () => void; onRestored: (at: number) => void }) {
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [fields, setFields] = useState<Fields>({})
  const [failure, setFailure] = useState('')
  const [busy, setBusy] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const confirmationRef = useRef<HTMLInputElement>(null)

  useEffect(() => nameRef.current?.focus(), [])

  const [checking, setChecking] = useState(false)
  const [restoreProblem, setRestoreProblem] = useState('')
  const [opened, setOpened] = useState<OpenedBackup | null>(null)
  const restoreRef = useRef<HTMLButtonElement>(null)
  const back = useRef(false)
  useLayoutEffect(() => {
    if (opened || !back.current) return
    back.current = false
    restoreRef.current?.focus()
  }, [opened])
  async function openBackup() {
    if (checking || busy) return
    setChecking(true)
    setRestoreProblem('')
    const result = await call(api.openBackupOnSetup())
    setChecking(false)
    if (!result?.ok) return setRestoreProblem(failureText(result))
    const { data } = result
    if (data.status === 'not-allowed') return onDone()
    if (data.status === 'busy') return setRestoreProblem(BUSY_TEXT)
    if (data.status === 'rejected') return setRestoreProblem(rejectedText(data.reason))
    if (data.status === 'ready') setOpened(data)
  }
  const close = (problem = '') => {
    back.current = true
    setRestoreProblem(problem)
    setOpened(null)
  }
  useShortcuts({ 'Alt+R': () => void openBackup() }, !opened)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy || checking) return
    setBusy(true)
    const result = await call(api.setupAdmin({ name, password, confirmation }))
    setBusy(false)
    if (!result?.ok) return setFailure(failureText(result))
    setFailure('')
    if (result.data.status === 'ok' || result.data.status === 'not-allowed') return onDone()
    const problems = result.data.fields as Fields
    setFields(problems)
    const first = (['name', 'password', 'confirmation'] as const).find((key) => problems[key])
    if (first) ({ name: nameRef, password: passwordRef, confirmation: confirmationRef })[first].current?.focus()
  }

  if (opened)
    return (
      <div className="app">
        <EntryBar />
        <main className="page">
          <RestoreScreen
            backup={opened}
            onRestore={(restorePassword, restoreName) => api.restoreOnSetup({ token: opened.token, name: restoreName, password: restorePassword })}
            onRestoring={() => undefined}
            onRestored={() => onRestored(opened.at)}
            onFailed={close}
            onExpired={() => close(EXPIRED_TEXT)}
            onNotAllowed={onDone}
            onCancel={() => close()}
          />
        </main>
      </div>
    )

  return (
    <div className="app">
      <EntryBar />
      <main className="page">
        <form className="nota" onSubmit={submit} noValidate>
          <div className="nota__head">
            <h1>Crear administrador</h1>
          </div>
          <div className="nota__sub small muted">
            <span>Es el primer perfil: podrá crear los demás y ver la bitácora.</span>
          </div>
          <div className="nota__body">
            <Field label="Nombre" type="text" value={name} onChange={setName} error={fields.name} inputRef={nameRef} />
            <Field label="Contraseña" value={password} onChange={setPassword} error={fields.password} inputRef={passwordRef} hint="Al menos 8 caracteres, distinta de tu nombre." />
            <Field label="Confirmación" value={confirmation} onChange={setConfirmation} error={fields.confirmation} inputRef={confirmationRef} />
            <AlertRegion>{failure || undefined}</AlertRegion>
            <div className="form-actions">
              <Button type="submit" shortcut="Enter" disabled={busy || checking}>
                Crear y entrar
              </Button>
            </div>
            <div>
              <div className="other-pc">
                <p>¿Ya usabas el programa en otra PC?</p>
                <Button ref={restoreRef} variant="secondary" shortcut="Alt+R" busy={checking} disabled={busy} onClick={() => void openBackup()}>
                  {checking ? 'Comprobando el respaldo…' : 'Restaurar un respaldo'}
                </Button>
              </div>
              <p role="status" className="sr-only">
                {checking ? 'Comprobando el respaldo…' : ''}
              </p>
              <ArrivalAlert>{restoreProblem || undefined}</ArrivalAlert>
            </div>
          </div>
        </form>
      </main>
    </div>
  )
}
