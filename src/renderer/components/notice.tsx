import { useEffect, useState, type ReactNode } from 'react'

/**
 * Avisos del sistema como regiones vivas montadas desde el primer render (design.md →
 * Accesibilidad): el lector de pantalla anuncia un cambio de contenido, no una región que aparece.
 * Vacías, no ocupan espacio ni muestran el marco del aviso. El color nunca va solo: siempre hay texto.
 */
export function StatusRegion({ tone, children }: { tone: 'info' | 'success' | 'warning'; children?: ReactNode }) {
  return (
    <div role="status" aria-live="polite" aria-atomic="true" className={children ? `notice notice--${tone}` : undefined}>
      {children}
    </div>
  )
}

/** Lo que ya existe al abrir la pantalla: la región se monta vacía y se llena después, para que se anuncie. */
function useArrived(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 100)
    return () => window.clearTimeout(timer)
  }, [])
  return ready
}
export function ArrivalStatus({ tone = 'success', children }: { tone?: 'success' | 'warning'; children?: ReactNode }) {
  return <StatusRegion tone={tone}>{useArrived() && children}</StatusRegion>
}
export function ArrivalAlert({ children }: { children?: ReactNode }) {
  return <AlertRegion>{useArrived() && children}</AlertRegion>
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
