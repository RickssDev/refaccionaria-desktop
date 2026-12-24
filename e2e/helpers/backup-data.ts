// Datos y selectores de ejemplo para los e2e de respaldos (005). No son del cliente.
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { ElectronApplication } from '@playwright/test'

/** Lo que responde el selector de Windows a partir de ahora: una ruta o `null` (cancelado). */
export const pickNext = (app: ElectronApplication, path: string | null) =>
  app.evaluate(({ dialog }, chosen) => {
    dialog.showOpenDialog = async () => ({ canceled: chosen === null, filePaths: chosen === null ? [] : [chosen] })
  }, path)

/** Como `pickNext`, pero el selector queda abierto hasta `releasePicker`. */
export const holdPicker = (app: ElectronApplication, path: string | null) =>
  app.evaluate(({ dialog }, chosen) => {
    dialog.showOpenDialog = () =>
      new Promise((resolve) => {
        Object.assign(globalThis, { releasePicker: () => resolve({ canceled: chosen === null, filePaths: chosen === null ? [] : [chosen] }) })
      })
  }, path)
export const pickerIsOpen = (app: ElectronApplication) => app.evaluate(() => 'releasePicker' in globalThis)
export const releasePicker = (app: ElectronApplication) =>
  app.evaluate(() => {
    const held = globalThis as unknown as { releasePicker?: () => void }
    held.releasePicker!()
    delete held.releasePicker
  })

/** Detiene un canal antes de que haga su trabajo, hasta `releaseChannel`. */
export const holdChannel = (app: ElectronApplication, name: string) =>
  app.evaluate(({ ipcMain }, channel) => {
    type Handler = (...args: unknown[]) => Promise<unknown>
    const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, Handler> })._invokeHandlers
    const real = handlers.get(channel)!
    const held = new Promise<void>((resolve) => Object.assign(globalThis, { releaseChannel: resolve }))
    handlers.set(channel, async (...args) => {
      await held
      return real(...args)
    })
  }, name)
export const releaseChannel = (app: ElectronApplication) => app.evaluate(() => (globalThis as unknown as { releaseChannel: () => void }).releaseChannel())

/** Con la app cerrada, una operación directa en su base. */
export function withDatabase<T>(userDataDir: string, work: (db: DatabaseSync) => T): T {
  const db = new DatabaseSync(join(userDataDir, 'data', 'refaccionaria.sqlite'))
  try {
    return work(db)
  } finally {
    db.close()
  }
}
export const setMeta = (userDataDir: string, key: string, value: string | null) =>
  withDatabase(userDataDir, (db) => {
    db.prepare('DELETE FROM app_meta WHERE key = ?').run(key)
    if (value !== null) db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run(key, value)
  })
export const DAY = 24 * 60 * 60 * 1000
