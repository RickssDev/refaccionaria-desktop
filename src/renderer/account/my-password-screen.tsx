import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Api } from '@shared/ipc/channels'
import type { Role } from '@shared/access/policy'
import { Button } from '../components/button'
import { Field } from '../components/field'
import { AlertRegion, StatusRegion } from '../components/notice'
import { call, failureText } from '../app/ipc'

type Fields = Partial<Record<'current' | 'password' | 'confirmation', string>>

/** Mi contraseña (CA8): reglas junto al campo y guardado anunciado en `role="status"`. */
export function MyPasswordScreen({ api, role }: { api: Api; role: Role }) {
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [fields, setFields] = useState<Fields>({})
  const [saved, setSaved] = useState('')
  const [failure, setFailure] = useState('')
  const currentRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const confirmationRef = useRef<HTMLInputElement>(null)
  useEffect(() => currentRef.current?.focus(), [])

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
    setSaved('')
    const result = await call(api.changePassword({ current, password, confirmation }))
    if (!result?.ok) return setFailure(failureText(result))
    setFailure('')
    let problems: Fields = {}
    if (result.data.status === 'ok') {
      setFields({})
      setCurrent('')
      setPassword('')
      setConfirmation('')
      setSaved('Contraseña guardada.')
      currentRef.current?.focus()
      return
    }
    if (result.data.status === 'wrong-password') problems = { current: 'La contraseña actual no es correcta.' }
    else problems = result.data.fields as Fields
    setFields(problems)
    const first = (['current', 'password', 'confirmation'] as const).find((key) => problems[key])
    if (first) ({ current: currentRef, password: passwordRef, confirmation: confirmationRef })[first].current?.focus()
  }

  return (
    <form className="nota" onSubmit={submit} noValidate>
      <div className="nota__head">
        <h1>Mi contraseña</h1>
      </div>
      {role === 'empleado' && (
        <div className="nota__sub small muted">
          <span>Las secciones del negocio llegan en próximas versiones.</span>
        </div>
      )}
      <div className="nota__body">
        <Field label="Contraseña actual" value={current} onChange={setCurrent} error={fields.current} inputRef={currentRef} />
        <Field label="Contraseña nueva" value={password} onChange={setPassword} error={fields.password} inputRef={passwordRef} hint="Al menos 8 caracteres, distinta de tu nombre." />
        <Field label="Confirmación" value={confirmation} onChange={setConfirmation} error={fields.confirmation} inputRef={confirmationRef} />
        <StatusRegion tone="success">{saved || undefined}</StatusRegion>
        <AlertRegion>{failure || undefined}</AlertRegion>
        <div className="form-actions">
          <Button type="submit" shortcut="Enter" disabled={busy}>
            Guardar contraseña
          </Button>
        </div>
      </div>
    </form>
  )
}
