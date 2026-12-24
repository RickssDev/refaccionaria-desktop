import { backup, DatabaseSync } from 'node:sqlite'

/**
 * Publica la copia preparada sobre la base viva con la copia en línea de SQLite (ADR 0009): el
 * destino cambia en una sola transacción, así que un corte deja la anterior o la nueva, completa.
 * Las conexiones abiertas ven lo nuevo en su siguiente lectura.
 *
 * Sin alias ni imports de Vite: `restore-crash.test.ts` ejecuta este mismo archivo en otro proceso.
 */
export async function publishDatabase(preparedFile: string, liveFile: string): Promise<void> {
  const prepared = new DatabaseSync(preparedFile, { readOnly: true })
  try {
    await backup(prepared, liveFile, { rate: 5000 })
  } finally {
    prepared.close()
  }
}
