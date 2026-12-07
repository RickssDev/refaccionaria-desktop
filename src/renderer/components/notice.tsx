import type { ReactNode } from 'react'

type Tone = 'info' | 'success' | 'error'

/**
 * Aviso del sistema. Informativo y éxito son una región `status` (el informativo con
 * `aria-busy` mientras carga); el error es `alert`. El color nunca va solo: siempre hay texto.
 */
export function Notice({ tone, title, children }: { tone: Tone; title?: string; children: ReactNode }) {
  if (tone === 'error') {
    return (
      <div role="alert" className="notice notice--error">
        {title && <p className="notice__title">{title}</p>}
        {children}
      </div>
    )
  }
  return (
    <p role="status" aria-busy={tone === 'info' ? true : undefined} className={`notice notice--${tone}`}>
      {children}
    </p>
  )
}
