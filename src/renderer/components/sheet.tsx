import type { ReactNode } from 'react'

/** Hoja de remisión del sistema, sin remate dentado (solo las notas lo llevan). */
export function Sheet({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <section className="sheet">
      <header className="sheet__header">{header}</header>
      {children}
    </section>
  )
}
