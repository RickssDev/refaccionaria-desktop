import type { DatabaseSync } from 'node:sqlite'
import type { Session } from '@shared/access/policy'
import type { AppStatus } from '@shared/schemas/app-status'
import { appendAudit } from './audit/audit-log'
import { createBackupService, createTurn, type BackupService, type Turn } from './backups/backup-service'
import type { Disk } from './backups/disk'
import { createRestoreService } from './backups/restore-service'
import { createAuthService, NO_SESSION_NAME } from './auth/auth-service'
import { createSessionStore, type SessionStore } from './auth/session'
import { createCatalogQueries } from './catalog/catalog-queries'
import { createListsService } from './catalog/lists-service'
import { createProductsService } from './catalog/products-service'
import type { StartupResult } from './db/startup'
import { inTransaction } from './db/transaction'
import { appChannels, configureAppChannels } from './ipc/channels/app'
import { createAuditChannels } from './ipc/channels/audit'
import { createAuthChannels } from './ipc/channels/auth'
import { createBackupChannels } from './ipc/channels/backups'
import { createCatalogChannels } from './ipc/channels/catalog'
import { createLedgerChannels } from './ipc/channels/ledger'
import { createSalesChannels } from './ipc/channels/sales'
import { createStockChannels } from './ipc/channels/stock'
import { createUsersChannels } from './ipc/channels/users'
import { createExclusiveGate, type ChannelDefinition, type DeniedCall, type ExclusiveGate } from './ipc/registry'
import type { Logger } from './logging/logger'
import { createLedgerQueries } from './ledger/ledger-queries'
import { createLedgerService } from './ledger/ledger-service'
import { createReturnsService } from './sales/returns-service'
import { createSalesQueries } from './sales/sales-queries'
import { createSalesService } from './sales/sales-service'
import { createStockQueries } from './stock/stock-queries'
import { createStockService } from './stock/stock-service'
import { createUsersService } from './users/users-service'

export interface BackupSetup {
  dataDir: string
  dbFile: string
  backupsDir: string
  disk: Disk
  pickFolder: () => Promise<string | null>
  pickFile: () => Promise<string | null>
}

export interface ChannelSetup {
  definitions: ChannelDefinition[]
  getSession: () => Session | null
  /** Deja cada rechazo por permiso en la bitácora (CA9, CA13). */
  onDenied?: (call: DeniedCall) => void
  /** Sesión del main; `null` si la base no está lista. */
  sessions: SessionStore | null
  /** Modo exclusivo al restaurar; el registro debe usar este mismo (005 TM12). */
  gate?: ExclusiveGate
  /** Respaldo diario (005 CA1): `index.ts` lo pide tras abrir la ventana y cada minuto. */
  runDaily?: BackupService['runDaily']
  /** Copia o restauración en curso: al salir se espera a que termine. */
  idle?: Turn['idle']
}

/**
 * Canales de la app según el estado del arranque. Con la base lista: sesión, servicios y todos
 * los canales; si la base no migró, solo `app:*` (estado y salir), como en la 001.
 */
export function buildChannels(options: {
  status: AppStatus
  db?: DatabaseSync
  logger: Logger
  quit: () => void
  clock?: () => number
  /** Carpetas, disco y selectores de Windows (005). Sin ellos no hay canales de respaldo. */
  backups?: BackupSetup
}): ChannelSetup {
  const { status, db, logger } = options
  configureAppChannels({ getStatus: () => status, quit: options.quit })
  if (status.state !== 'ready' || !db) return { definitions: [...appChannels], getSession: () => null, sessions: null }

  const sessions = createSessionStore()
  const clock = options.clock
  const auth = createAuthService({ db, sessions, logger, clock })
  const users = createUsersService({ db, sessions, logger, clock })
  const onDenied = (call: DeniedCall) => {
    const row = call.session ? (db.prepare('SELECT name FROM users WHERE id = ?').get(call.session.userId) as { name: string } | undefined) : undefined
    inTransaction(db, () =>
      appendAudit(
        db,
        {
          operationId: call.operationId,
          actorUserId: call.session?.userId ?? null,
          actorName: row?.name ?? NO_SESSION_NAME,
          action: 'access.denied',
          result: 'rechazado',
          detail: { channel: call.channel, reason: call.reason }
        },
        (clock ?? Date.now)()
      )
    )
  }
  const catalog = createCatalogChannels({
    queries: createCatalogQueries(db),
    products: createProductsService({ db, sessions, logger, clock }),
    lists: createListsService({ db, sessions, logger, clock }),
    logger,
    onDenied
  })
  const stock = createStockChannels({ stock: createStockService({ db, sessions, logger, clock }), history: createStockQueries(db) })
  const sales = createSalesChannels({
    sales: createSalesService({ db, sessions, logger, clock }),
    returns: createReturnsService({ db, sessions, logger, clock }),
    queries: createSalesQueries(db, clock)
  })
  const ledger = createLedgerChannels({ ledger: createLedgerService({ db, sessions, logger, clock }), queries: createLedgerQueries(db, clock) })
  const base: ChannelSetup = {
    definitions: [...appChannels, ...createAuthChannels(auth), ...createUsersChannels(users), ...createAuditChannels({ db }), ...catalog, ...stock, ...sales, ...ledger],
    getSession: () => sessions.get(),
    onDenied,
    sessions
  }
  if (!options.backups) return base
  const { pickFolder, pickFile, ...places } = options.backups
  const turn = createTurn()
  const gate = createExclusiveGate()
  const backups = createBackupService({ db, sessions, logger, clock, turn, ...places })
  const restores = createRestoreService({ db, sessions, logger, clock, turn, gate, ...places })
  return {
    ...base,
    definitions: [...base.definitions, ...createBackupChannels({ backups, restores, pickFolder, pickFile, logger, onDenied })],
    gate,
    runDaily: () => backups.runDaily(),
    idle: () => turn.idle()
  }
}

/** Dependencias del arranque (Electron real en `index.ts`, dobles en los tests). */
export interface BootstrapDeps {
  logger: Logger
  startDatabase: () => Promise<StartupResult>
  registerChannels: (status: AppStatus) => void
  createWindow: () => void
  exit: (code: number) => void
}

/**
 * Arranque tras `ready` (CA10, TM6): base de datos → canales IPC → ventana. Si algo falla (p. ej.
 * un canal sin regla de acceso), se registra `app.fatal` con el motivo, se cierra la base y la app
 * sale con código 1 en lugar de quedarse sin ventana.
 */
export async function bootstrap(deps: BootstrapDeps): Promise<{ close: () => void } | null> {
  let close: () => void = () => undefined
  try {
    const started = await deps.startDatabase()
    close = started.close
    deps.registerChannels(started.status)
    deps.createWindow()
    return { close }
  } catch (error) {
    deps.logger.error('app.fatal', {
      context: { error: error instanceof Error ? error.name : 'desconocido', message: error instanceof Error ? error.message : String(error) }
    })
    try {
      close()
    } catch {
      // la base ya estaba cerrada
    }
    deps.exit(1)
    return null
  }
}
