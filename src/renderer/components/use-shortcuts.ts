import { useEffect, useLayoutEffect, useRef } from 'react'

/** Combinación de una pulsación como se escribe en los `<kbd>`: `Ctrl+Q`, `Alt+U`, `Ctrl+N`. */
export function comboOf(event: KeyboardEvent): string {
  const key = event.key.length === 1 ? event.key.toUpperCase() : event.key
  return `${event.ctrlKey ? 'Ctrl+' : ''}${event.altKey ? 'Alt+' : ''}${key}`
}

/**
 * Atajos de teclado de una pantalla (P21). Cada atajo debe estar visible en un `<kbd>` junto a su
 * acción. Con un diálogo modal abierto no actúan: el diálogo tiene el foco.
 */
export function useShortcuts(shortcuts: Record<string, (() => void) | undefined>, enabled = true) {
  const current = useRef(shortcuts)
  useLayoutEffect(() => {
    current.current = shortcuts
  })
  useEffect(() => {
    if (!enabled) return
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return
      const action = current.current[comboOf(event)]
      if (!action) return
      event.preventDefault()
      action()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])
}
