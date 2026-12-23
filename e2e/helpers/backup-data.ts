// Datos y selectores de ejemplo para los e2e de respaldos (005). No son del cliente.
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { ElectronApplication } from '@playwright/test'

/** Lo que responde el selector de Windows a partir de ahora: una ruta o `null` (cancelado). */
export const pickNext = (app: ElectronApplication, path: string | null) =>
  app.evaluate(({ dialog }, chosen) => {
    dialog.showOpenDialog = async () => ({ canceled: chosen === null, filePaths: chosen === null ? [] : [chosen] })
  }, path)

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
