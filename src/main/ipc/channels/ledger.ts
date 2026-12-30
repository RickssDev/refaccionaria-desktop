import { rolesFor } from '@shared/access/policy'
import { LedgerGetInput, LedgerGetResult, LedgerListInput, LedgerPage, LedgerRemoveInput, LedgerRemoveResult, LedgerSaveInput, LedgerSaveResult } from '@shared/schemas/ledger'
import type { LedgerQueries } from '../../ledger/ledger-queries'
import type { LedgerService } from '../../ledger/ledger-service'
import { defineChannel } from '../registry'

const manage = rolesFor('ledger.manage')

/** Canales `ledger:*` (010 CA8): gastos, otros ingresos y cuentas, solo administradores. */
export function createLedgerChannels({ ledger, queries }: { ledger: LedgerService; queries: LedgerQueries }) {
  return [
    defineChannel({ name: 'ledger:get', access: manage, input: LedgerGetInput, handler: (input) => LedgerGetResult.parse(queries.get(input)) }),
    defineChannel({ name: 'ledger:list', access: manage, input: LedgerListInput, handler: (input) => LedgerPage.parse(queries.list(input)) }),
    defineChannel({ name: 'ledger:save', access: manage, input: LedgerSaveInput, handler: (input, { operationId }) => LedgerSaveResult.parse(ledger.save(input, { operationId })) }),
    defineChannel({ name: 'ledger:remove', access: manage, input: LedgerRemoveInput, handler: (input, { operationId }) => LedgerRemoveResult.parse(ledger.remove(input, { operationId })) })
  ]
}
