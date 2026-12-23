import { rolesFor } from '@shared/access/policy'
import { SaveMovementInput, SaveMovementResult, StockHistory, StockHistoryInput } from '@shared/schemas/stock'
import type { StockQueries } from '../../stock/stock-queries'
import type { StockService } from '../../stock/stock-service'
import { defineChannel } from '../registry'

const manage = rolesFor('stock.manage')

/** Canales `stock:*` (004 CA11): mover existencias y ver su historial es solo para administradores. */
export function createStockChannels({ stock, history }: { stock: StockService; history: StockQueries }) {
  return [
    defineChannel({
      name: 'stock:save-movement',
      access: manage,
      input: SaveMovementInput,
      handler: (input, { operationId }) => SaveMovementResult.parse(stock.save(input, { operationId }))
    }),
    defineChannel({ name: 'stock:history', access: manage, input: StockHistoryInput, handler: (input) => StockHistory.parse(history.history(input)) })
  ]
}
