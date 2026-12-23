import { useLayoutEffect, useRef } from 'react'

/** Combinación de una pulsación como se escribe en los `<kbd>`: `Ctrl+Q`, `Alt+U`, `Ctrl+Shift+G`. */
export function comboOf(event: KeyboardEvent): string {
  const character = event.key.length === 1
  const key = character ? event.key.toUpperCase() : event.key
  // En un carácter suelto, Shift solo sirve para escribirlo («?»): no es otro atajo.
  const shift = event.shiftKey && (!character || event.ctrlKey || event.altKey)
  return `${event.ctrlKey ? 'Ctrl+' : ''}${event.altKey ? 'Alt+' : ''}${shift ? 'Shift+' : ''}${key}`
}

/**
 * Ejecuta el atajo de una pulsación. No actúa mientras se compone un acento ni con AltGr (que
 * Windows envía como Ctrl+Alt para escribir «@»); mantener la tecla actúa una sola vez.
 */
export function runShortcut(event: KeyboardEvent, shortcuts: Record<string, (() => void) | undefined>): void {
  if (event.isComposing || event.getModifierState('AltGraph')) return
  const action = shortcuts[comboOf(event)]
  if (!action) return
  event.preventDefault()
  if (!event.repeat) action()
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
  // Con el dibujo, no después: una tecla pulsada justo al aparecer la pantalla se perdería.
  useLayoutEffect(() => {
    if (!enabled) return
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return
      runShortcut(event, current.current)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])
}
