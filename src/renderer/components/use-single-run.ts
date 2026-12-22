import { useRef, useState } from 'react'

/** Ejecuta una acción sin repetirla mientras sigue en curso (doble `Enter`). */
export function useSingleRun(): { busy: boolean; run: (action: () => Promise<void>) => Promise<void> } {
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const run = async (action: () => Promise<void>) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      await action()
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  return { busy, run }
}
