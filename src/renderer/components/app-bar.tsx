import { can, type Role } from '@shared/access/policy'
import { Button } from './button'
import { Monogram } from './monogram'

export type Section = 'catalog' | 'users' | 'backups' | 'audit' | 'account'
export const ROLE_LABEL: Record<Role, string> = { admin: 'Administrador', empleado: 'Empleado' }

const SECTIONS: { id: Section; label: string; shortcut: string; allowed: (role: Role) => boolean }[] = [
  { id: 'catalog', label: 'Catálogo', shortcut: 'Alt+T', allowed: (role) => can(role, 'catalog.read') },
  { id: 'users', label: 'Usuarios', shortcut: 'Alt+U', allowed: (role) => can(role, 'users.manage') },
  { id: 'backups', label: 'Respaldos', shortcut: 'Alt+P', allowed: (role) => can(role, 'backups.manage') },
  { id: 'audit', label: 'Bitácora', shortcut: 'Alt+B', allowed: (role) => can(role, 'audit.read') }
]

/** Secciones que puede abrir un rol, con su atajo (el main sigue siendo la guarda real). */
export const sectionsFor = (role: Role) => SECTIONS.filter((s) => s.allowed(role))

function Brand() {
  return (
    <span className="brand">
      <Monogram />
      Refaccionaria
    </span>
  )
}

const today = () =>
  new Intl.DateTimeFormat('es-MX', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
    .format(new Date())
    .replace(/[.,]/g, '')

/** Barra de la Entrada y de Crear administrador: solo la marca y la fecha. */
export function EntryBar() {
  return (
    <header className="bar">
      <Brand />
      <span className="bar__date small muted mono">{today()}</span>
    </header>
  )
}

/**
 * Barra de la app (system.md): marca, secciones del rol con su atajo, nombre y rol, «Mi
 * contraseña» y «Salir». Con la contraseña pendiente solo queda «Salir».
 */
export function AppBar({
  name,
  role,
  current,
  pending,
  paused,
  onNavigate,
  onLogout
}: {
  name: string
  role: Role
  current?: Section
  pending?: boolean
  /** Mientras se restaura un respaldo no responde ni recibe el foco (005 CA8). */
  paused?: boolean
  onNavigate: (section: Section) => void
  onLogout: () => void
}) {
  const go = (section: Section) => (event: React.MouseEvent) => {
    event.preventDefault()
    onNavigate(section)
  }
  return (
    <header className="bar" inert={paused}>
      <Brand />
      {!pending && sectionsFor(role).length > 0 && (
        <nav className="nav" aria-label="Secciones">
          {sectionsFor(role).map((s) => (
            <a key={s.id} href="#" aria-current={current === s.id ? 'page' : undefined} aria-keyshortcuts={s.shortcut} onClick={go(s.id)}>
              {s.label} <kbd>{s.shortcut}</kbd>
            </a>
          ))}
        </nav>
      )}
      <div className="who">
        <p className="who__name">
          <strong>{name}</strong>
          <span className="small muted">{ROLE_LABEL[role]}</span>
        </p>
        {!pending && (
          <a className="button button--quiet" href="#" aria-current={current === 'account' ? 'page' : undefined} aria-keyshortcuts="Alt+C" onClick={go('account')}>
            Mi contraseña <kbd>Alt+C</kbd>
          </a>
        )}
        <Button variant="secondary" shortcut="Ctrl+Q" onClick={onLogout}>
          Salir
        </Button>
      </div>
    </header>
  )
}
