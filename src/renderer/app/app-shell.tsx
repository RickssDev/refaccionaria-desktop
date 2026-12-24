import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { can } from '@shared/access/policy'
import type { Api } from '@shared/ipc/channels'
import type { AuthState } from '@shared/schemas/auth'
import { MyPasswordScreen } from '../account/my-password-screen'
import { AuditScreen } from '../audit/audit-screen'
import { restoredText } from '../backups/backup-text'
import { BackupsScreen } from '../backups/backups-screen'
import { useBackupWork } from '../backups/use-backup-work'
import { CatalogScreen } from '../catalog/catalog-screen'
import type { CaptureState, LeaveGuard } from '../catalog/product-form'
import { LoginScreen } from '../auth/login-screen'
import { NewPasswordScreen } from '../auth/new-password-screen'
import { SetupAdminScreen } from '../auth/setup-admin-screen'
import { AppBar, type Section } from '../components/app-bar'
import { ConfirmDialog } from '../components/confirm-dialog'
import { useShortcuts } from '../components/use-shortcuts'
import { StartupScreen } from '../startup/startup-screen'
import { UsersScreen } from '../users/users-screen'
import { call, failureText } from './ipc'

/**
 * Máquina de estados de pantallas (ADR 0008, sin router): arranque (pantalla de la 001) → sin
 * perfiles: Crear administrador → sin sesión: Entrada → contraseña pendiente: Contraseña nueva →
 * sesión: Marco. El main decide; el renderer solo refleja `auth:get-state`.
 */
export function AppShell({ api, initialSection }: { api: Api; initialSection?: Section }) {
  const [ready, setReady] = useState(false)
  if (!ready) return <StartupScreen api={api} onReady={() => setReady(true)} />
  return <Session api={api} initialSection={initialSection} />
}

function Session({ api, initialSection }: { api: Api; initialSection?: Section }) {
  const [state, setState] = useState<AuthState | null>(null)
  const [receivedAt, setReceivedAt] = useState(0)
  const [failure, setFailure] = useState('')
  const refresh = useCallback(async () => {
    const result = await call(api.getAuthState())
    if (result?.ok) {
      setReceivedAt(Date.now())
      setState(result.data)
    }
    else setFailure(failureText(result))
  }, [api])
  useEffect(() => {
    void Promise.resolve().then(refresh)
  }, [refresh])
  /** Mensaje de la Entrada tras restaurar (005 CA8); se quita al entrar. */
  const [notice, setNotice] = useState('')
  const enter = useCallback(async () => {
    await refresh()
    setNotice('')
  }, [refresh])
  const restored = useCallback(
    async (at: number) => {
      setNotice(restoredText(at, Date.now()))
      await refresh()
    },
    [refresh]
  )
  const logout = useCallback(async () => {
    await call(api.logout())
    await refresh()
  }, [api, refresh])

  if (failure)
    return (
      <main className="screen">
        <div className="sheet" role="alert">
          <h1 className="notice__title">No se pudo iniciar Refaccionaria</h1>
          <p>{failure}</p>
        </div>
      </main>
    )
  if (!state) return <main className="screen" aria-busy="true" />
  if (state.setupRequired) return <SetupAdminScreen api={api} onDone={refresh} onRestored={restored} />
  if (!state.session) return <LoginScreen api={api} profiles={state.profiles} receivedAt={receivedAt} notice={notice} onDone={notice ? enter : refresh} />
  if (state.session.mustChangePassword) return <NewPasswordScreen api={api} session={state.session} onDone={refresh} onLogout={logout} />
  return <Frame api={api} session={state.session} initialSection={initialSection} onLogout={logout} onRestored={restored} />
}

function Frame({
  api,
  session,
  initialSection,
  onLogout,
  onRestored
}: {
  api: Api
  session: NonNullable<AuthState['session']>
  initialSection?: Section
  onLogout: () => void
  onRestored: (at: number) => void
}) {
  const [section, setSection] = useState<Section>(initialSection ?? 'catalog')
  // Cada visita al Catálogo empieza de nuevo, también si ya se estaba en él: lista completa y foco en buscar.
  const [visit, setVisit] = useState(0)
  // Salir de una captura con cambios pregunta antes: por atajo, por la barra o al cerrar sesión (003 CA5).
  const capture = useRef<(() => CaptureState) | null>(null)
  const [pending, setPending] = useState<{ action: () => void } | null>(null)
  const guard = useMemo<LeaveGuard>(
    () => ({
      watch: (state) => {
        capture.current = state
      },
      leave: (action) => {
        const state = capture.current?.() ?? 'clean'
        if (state === 'changed') setPending({ action })
        else if (state === 'clean') action()
      }
    }),
    []
  )
  /** Mientras se restaura, ni la Barra ni los atajos responden (005 CA8). */
  const [restoring, setRestoring] = useState(false)
  /** Vive aquí para que una copia en curso no se pierda de vista al cambiar de sección (005 CA4). */
  const backupWork = useBackupWork(api)
  const go = (next: Section) =>
    guard.leave(() => {
      if (section === 'backups') backupWork.leave()
      setSection(next)
      setVisit((n) => n + 1)
    })
  const logout = () => guard.leave(onLogout)
  useShortcuts({
    'Ctrl+Q': logout,
    'Alt+T': () => go('catalog'),
    'Alt+C': () => go('account'),
    'Alt+U': can(session.role, 'users.manage') ? () => go('users') : undefined,
    'Alt+P': can(session.role, 'backups.manage') ? () => go('backups') : undefined,
    'Alt+B': can(session.role, 'audit.read') ? () => go('audit') : undefined
  }, !restoring)
  return (
    <div className="app">
      <AppBar name={session.name} role={session.role} current={section} paused={restoring} onNavigate={go} onLogout={logout} />
      <main className="page">
        {section === 'catalog' && <CatalogScreen key={visit} api={api} role={session.role} guard={guard} onBackups={() => go('backups')} />}
        {section === 'users' && can(session.role, 'users.manage') && <UsersScreen api={api} />}
        {section === 'backups' && can(session.role, 'backups.manage') && <BackupsScreen key={visit} api={api} work={backupWork} onRestoring={setRestoring} onRestored={onRestored} />}
        {section === 'audit' && can(session.role, 'audit.read') && <AuditScreen api={api} />}
        {section === 'account' && <MyPasswordScreen api={api} />}
      </main>
      {pending && (
        <ConfirmDialog
          title="¿Descartar lo que escribiste?"
          confirm="Descartar"
          cancel="Seguir capturando"
          safe
          onClose={() => setPending(null)}
          onConfirm={() => {
            setPending(null)
            pending.action()
          }}
        >
          <p>Esta captura tiene cambios sin guardar.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
