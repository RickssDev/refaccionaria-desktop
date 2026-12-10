import type { ReactNode } from 'react'

/**
 * Avisos del sistema como regiones vivas montadas desde el primer render (design.md →
 * Accesibilidad): el lector de pantalla anuncia un cambio de contenido, no una región que aparece.
 * Vacías, no ocupan espacio ni muestran el marco del aviso. El color nunca va solo: siempre hay texto.
 */
export function StatusRegion({ tone, children }: { tone: 'info' | 'success'; children?: ReactNode }) {
  return (
    <div role="status" aria-live="polite" aria-atomic="true" className={children ? `notice notice--${tone}` : undefined}>
      {children}
    </div>
  )
}

/** Región de error (`alert`). El título va dentro del contenido con `NoticeTitle`. */
export function AlertRegion({ children }: { children?: ReactNode }) {
  return (
    <div role="alert" className={children ? 'notice notice--error' : undefined}>
      {children}
    </div>
  )
}

export function NoticeTitle({ children }: { children: ReactNode }) {
  return <p className="notice__title">{children}</p>
}
