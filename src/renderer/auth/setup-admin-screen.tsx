import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Api } from '@shared/ipc/channels'
import { EntryBar } from '../components/app-bar'
import { Button } from '../components/button'
import { Field } from '../components/field'
import { AlertRegion } from '../components/notice'
import { call, failureText } from '../app/ipc'

type Fields = Partial<Record<'name' | 'password' | 'confirmation', string>>

/** Primer arranque (CA1): crear el perfil de administrador y entrar. */
export function SetupAdminScreen({ api, onDone }: { api: Api; onDone: () => void }) {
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

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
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
              <Button type="submit" shortcut="Enter" disabled={busy}>
                Crear y entrar
              </Button>
            </div>
          </div>
        </form>
      </main>
    </div>
  )
}
