import { z } from 'zod'

/** Estado del arranque que muestra la pantalla provisional (spec 001, CA1 y CA5). */
export const AppStatus = z
  .object({
    version: z.string(),
    schemaVersion: z.number().int().nonnegative(),
    state: z.enum(['ready', 'migration-failed']),
    backupDir: z.string().optional()
  })
  .strict()
export type AppStatus = z.infer<typeof AppStatus>

/** Canal sin argumentos. */
export const Empty = z.undefined()
