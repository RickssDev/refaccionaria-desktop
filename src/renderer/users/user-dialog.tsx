import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Api } from '@shared/ipc/channels'
import type { Role } from '@shared/access/policy'
import type { UserListItem } from '@shared/schemas/users'
import { Button } from '../components/button'
import { Dialog } from '../components/dialog'
import { Field } from '../components/field'
import { AlertRegion } from '../components/notice'
import { call, failureText } from '../app/ipc'

export const LIMIT_TEXT = {
  profiles: 'Ya hay 3 perfiles activos. Desactiva uno para crear o reactivar otro.',
  admins: 'Ya hay 2 administradores activos. Haz empleado a uno para nombrar otro.'
} as const
const TEMP_HINT = 'Dísela en persona: deberá cambiarla al entrar. Al menos 8 caracteres, distinta de su nombre.'

/** Crear perfil (CA5): nombre, rol y contraseña temporal; el límite sale en la alerta del diálogo. */
export function CreateUserDialog({ api, onClose, onCreated }: { api: Api; onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('empleado')
  const [temporaryPassword, setTemporaryPassword] = useState('')
  const [fields, setFields] = useState<Partial<Record<'name' | 'temporaryPassword', string>>>({})
  const [alert, setAlert] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  useEffect(() => nameRef.current?.focus(), [])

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
    const result = await call(api.createUser({ name, role, temporaryPassword }))
    if (!result?.ok) return setAlert(failureText(result))
    const data = result.data
    if (data.status === 'ok') return onCreated(data.id)
    setFields(data.status === 'invalid' ? data.fields : {})
    if (data.status === 'invalid') (data.fields.name ? nameRef : passwordRef).current?.focus()
    setAlert(data.status === 'limit' ? LIMIT_TEXT[data.limit] : data.status === 'duplicate-name' ? 'Ya existe un perfil con ese nombre, aunque esté desactivado.' : '')
  }

  return (
    <Dialog title="Crear perfil" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Field label="Nombre" type="text" value={name} onChange={setName} error={fields.name} inputRef={nameRef} />
        <fieldset className="field choices">
          <legend>Rol</legend>
          {(['empleado', 'admin'] as const).map((r) => (
            <label key={r}>
              <input type="radio" name="rol" checked={role === r} onChange={() => setRole(r)} />
              {r === 'admin' ? 'Administrador' : 'Empleado'}
            </label>
          ))}
        </fieldset>
        <Field label="Contraseña temporal" value={temporaryPassword} onChange={setTemporaryPassword} error={fields.temporaryPassword} inputRef={passwordRef} hint={TEMP_HINT} />
        <AlertRegion>{alert || undefined}</AlertRegion>
        <div className="form-actions">
          <Button variant="quiet" shortcut="Esc" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" shortcut="Enter" disabled={busy}>
            Crear
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

/** Restablecer contraseña (CA6): contraseña temporal con cambio obligatorio al entrar. */
export function ResetPasswordDialog({ api, user, onClose, onDone }: { api: Api; user: UserListItem; onClose: () => void; onDone: () => void }) {
  const [temporaryPassword, setTemporaryPassword] = useState('')
  const [error, setError] = useState<string>()
  const [alert, setAlert] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => ref.current?.focus(), [])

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
    const result = await call(api.resetUserPassword({ userId: user.id, temporaryPassword }))
    if (!result?.ok) return setAlert(failureText(result))
    const data = result.data
    if (data.status === 'ok') return onDone()
    if (data.status === 'invalid') {
      setError(data.fields.temporaryPassword)
      ref.current?.focus()
    } else setAlert('Tu propia contraseña se cambia en Mi contraseña.')
  }

  return (
    <Dialog title="Restablecer contraseña" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p>
          Para <strong>{user.name}</strong>.
        </p>
        <Field label="Contraseña temporal" value={temporaryPassword} onChange={setTemporaryPassword} error={error} inputRef={ref} hint={TEMP_HINT} />
        <AlertRegion>{alert || undefined}</AlertRegion>
        <div className="form-actions">
          <Button variant="quiet" shortcut="Esc" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" shortcut="Enter" disabled={busy}>
            Restablecer
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
