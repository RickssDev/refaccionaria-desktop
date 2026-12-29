import { can, rolesFor } from '@shared/access/policy'
import { CompleteDiscountedInput, CompleteSaleInput, CompleteSaleResult, MySalesInput, QuoteInput, QuoteResult, ReturnInput, ReturnResult, SalesListInput, SalesPage } from '@shared/schemas/sales'
import type { ReturnsService } from '../../sales/returns-service'
import type { SalesQueries } from '../../sales/sales-queries'
import type { SalesService } from '../../sales/sales-service'
import { defineChannel } from '../registry'

const sell = rolesFor('sales.sell')

/** Canales `sale:*` (008 CA10, CA11): vender y ver lo propio de hoy, los dos roles; otro precio, las ventas de todos y cancelar o devolver (009 CA9), solo administradores. */
export function createSalesChannels({ sales, returns, queries }: { sales: SalesService; returns: ReturnsService; queries: SalesQueries }) {
  return [
    defineChannel({
      name: 'sale:quote',
      access: sell,
      input: QuoteInput,
      handler: ({ productIds }, { session }) => QuoteResult.parse(queries.quote(productIds, { withCost: can(session?.role, 'sales.discount') }))
    }),
    defineChannel({
      name: 'sale:complete',
      access: sell,
      input: CompleteSaleInput,
      handler: (input, { operationId }) => CompleteSaleResult.parse(sales.complete(input, { operationId }))
    }),
    defineChannel({
      name: 'sale:complete-discounted',
      access: rolesFor('sales.discount'),
      input: CompleteDiscountedInput,
      handler: (input, { operationId }) => CompleteSaleResult.parse(sales.completeDiscounted(input, { operationId }))
    }),
    defineChannel({
      name: 'sale:return',
      access: rolesFor('sales.return'),
      input: ReturnInput,
      handler: (input, { operationId }) => ReturnResult.parse(returns.save(input, { operationId }))
    }),
    defineChannel({ name: 'sale:mine', access: sell, input: MySalesInput, handler: (input, { session }) => SalesPage.parse(queries.mine(session!.userId, input)) }),
    defineChannel({ name: 'sale:list', access: rolesFor('sales.read-all'), input: SalesListInput, handler: (input) => SalesPage.parse(queries.list(input)) })
  ]
}
