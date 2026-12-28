import { useCallback, useEffect, useRef, useState } from 'react'
import type { Api } from '@shared/ipc/channels'
import type { ChangeUserResult, UserListItem } from '@shared/schemas/users'
import { ROLE_LABEL } from '../components/app-bar'
import { Button } from '../components/button'
import { AlertRegion, StatusRegion } from '../components/notice'
import { SelectableRow } from '../components/selectable-row'
import { useShortcuts } from '../components/use-shortcuts'
import { call, failureText } from '../app/ipc'
import { CreateUserDialog, LIMIT_TEXT, ResetPasswordDialog } from './user-dialog'

const MAX_ACTIVE = 3

/**
 * Usuarios (candidato c6, CA5, CA7): renglones elegibles con radios (↑ ↓; refinado 2026-12-15),
 * el elegido se abre con sus acciones en una columna fija y los atajos actúan sobre él.
 */
export function UsersScreen({ api }: { api: Api }) {
  const [users, setUsers] = useState<UserListItem[]>([])
  const [selected, setSelected] = useState<string>()
  const [dialog, setDialog] = useState<'create' | 'reset' | null>(null)
  const [status, setStatus] = useState('')
  const [alert, setAlert] = useState('')

  const load = useCallback(async () => {
    const result = await call(api.listUsers())
    if (!result?.ok) return setAlert(failureText(result))
    setUsers(result.data)
    setSelected((current) => (result.data.some((u) => u.id === current) ? current : result.data[0]?.id))
  }, [api])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  // Al entrar a la sección el foco va al título (R5); tras una acción de renglón, al perfil (R6).
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => titleRef.current?.focus(), [])
  const focusRow = (id: string) => document.getElementById(`usuario-${id}`)?.focus()

  const target = users.find((u) => u.id === selected)
  const actionable = target && !target.isSelf

  function announce(result: Awaited<ReturnType<typeof call<ChangeUserResult>>>, done: string) {
    setStatus('')
    setAlert('')
    if (!result?.ok) return setAlert(failureText(result))
    const data = result.data
    if (data.status === 'ok') setStatus(done)
    else if (data.status === 'limit') setAlert(LIMIT_TEXT[data.limit])
    else if (data.status === 'last-admin') setAlert('Es el único administrador activo: no se puede desactivar ni cambiar su rol.')
    else setAlert('Tu propio perfil no se cambia desde aquí.')
    void load()
  }

  const toggleRole = async () => {
    if (!actionable || !target.active || target.isLastAdmin) return
    const role = target.role === 'admin' ? 'empleado' : 'admin'
    announce(await call(api.setUserRole({ userId: target.id, role })), `${target.name} ahora es ${ROLE_LABEL[role].toLowerCase()}.`)
    focusRow(target.id)
  }
  const setActive = async (active: boolean) => {
    if (!actionable || target.active === active || (!active && target.isLastAdmin)) return
    announce(await call(api.setUserActive({ userId: target.id, active })), `${target.name} ${active ? 'reactivado' : 'desactivado'}.`)
    focusRow(target.id)
  }

  useShortcuts({
    'Ctrl+N': () => setDialog('create'),
    'Alt+R': () => actionable && target.active && setDialog('reset'),
    'Alt+A': () => void toggleRole(),
    'Alt+D': () => void setActive(false),
    'Alt+E': () => void setActive(true)
  })

  const activeCount = users.filter((u) => u.active).length

  return (
    <section className="nota" aria-labelledby="usuarios-titulo">
      <div className="nota__head">
        <h1 id="usuarios-titulo" ref={titleRef} tabIndex={-1}>
          Usuarios
        </h1>
        <Button shortcut="Ctrl+N" onClick={() => setDialog('create')}>
          Crear perfil
        </Button>
      </div>
      <div className="nota__sub small muted">
        <span>
          Máximo 3 perfiles, 2 administradores. Activos: <span className="mono">{activeCount}</span> de <span className="mono">{MAX_ACTIVE}</span>.
        </span>
        <span>
          <kbd>↑</kbd> <kbd>↓</kbd> elegir
        </span>
      </div>
      <fieldset className="choices-group">
        <legend className="sr-only">Elige un perfil</legend>
        <ul className="r-list">
          {users.map((u) => (
            <SelectableRow
              key={u.id}
              id={`usuario-${u.id}`}
              group="usuario"
              checked={selected === u.id}
              off={!u.active}
              onSelect={() => setSelected(u.id)}
              name={
                <>
                  {u.name}
                  {u.isSelf && <span className="small muted"> (tú)</span>}
                </>
              }
              meta={
                <>
                  {ROLE_LABEL[u.role]} · <strong>{u.active ? 'Activo' : 'Desactivado'}</strong>
                  {!u.active && (
                    <>
                      {' '}
                      · elígelo y pulsa <kbd>Alt+E</kbd> para reactivarlo
                    </>
                  )}
                  {u.isLastAdmin && <> · Es el único administrador activo: no se puede desactivar ni cambiar su rol.</>}
                </>
              }
            >
              <Actions user={u} onReset={() => setDialog('reset')} onRole={toggleRole} onActive={setActive} />
            </SelectableRow>
          ))}
        </ul>
      </fieldset>
      <StatusRegion tone="success">{status || undefined}</StatusRegion>
      <AlertRegion>{alert || undefined}</AlertRegion>
      {dialog === 'create' && (
        <CreateUserDialog
          api={api}
          onClose={() => setDialog(null)}
          onCreated={(id) => {
            setDialog(null)
            setSelected(id)
            setStatus('Perfil creado. Dile su contraseña temporal en persona.')
            void load()
          }}
        />
      )}
      {dialog === 'reset' && target && (
        <ResetPasswordDialog
          api={api}
          user={target}
          onClose={() => setDialog(null)}
          onDone={() => {
            setDialog(null)
            setStatus(`Contraseña restablecida. ${target.name} deberá cambiarla al entrar.`)
            void load()
          }}
        />
      )}
    </section>
  )
}

function Actions({ user, onReset, onRole, onActive }: { user: UserListItem; onReset: () => void; onRole: () => void; onActive: (active: boolean) => void }) {
  if (user.isSelf) return <p className="small muted">Es tu perfil: tu contraseña se cambia en Mi contraseña.</p>
  if (!user.active)
    return (
      <div className="row-actions">
        <Button variant="row" shortcut="Alt+E" onClick={() => onActive(true)}>
          Reactivar
        </Button>
      </div>
    )
  return (
    <div className="row-actions">
      <Button variant="row" shortcut="Alt+R" onClick={onReset}>
        Restablecer contraseña
      </Button>
      {!user.isLastAdmin && (
        <Button variant="row" shortcut="Alt+A" onClick={onRole}>
          {user.role === 'admin' ? 'Hacer empleado' : 'Hacer administrador'}
        </Button>
      )}
      {!user.isLastAdmin && (
        <Button variant="row" danger shortcut="Alt+D" onClick={() => onActive(false)}>
          Desactivar
        </Button>
      )}
    </div>
  )
}
