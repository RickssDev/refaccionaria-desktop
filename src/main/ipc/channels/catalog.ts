import { rolesFor } from '@shared/access/policy'
import { Empty } from '@shared/schemas/app-status'
import {
  CatalogOptions,
  CreateProductInput,
  CreateProductResult,
  DeleteCategoryInput,
  DeleteListResult,
  DeleteModelInput,
  GetProductResult,
  NextCode,
  ProductIdInput,
  SaveCategoryInput,
  SaveCategoryResult,
  SaveModelInput,
  SaveModelResult,
  SearchInput,
  SearchResult,
  SetProductActiveInput,
  SetProductActiveResult,
  UpdateProductInput,
  UpdateProductResult
} from '@shared/schemas/catalog'
import type { CatalogQueries } from '../../catalog/catalog-queries'
import type { ListsService } from '../../catalog/lists-service'
import type { ProductsService } from '../../catalog/products-service'
import type { Logger } from '../../logging/logger'
import { defineChannel, type DeniedCall } from '../registry'

export interface CatalogChannelDeps {
  queries: CatalogQueries
  products: ProductsService
  lists: ListsService
  logger: Logger
  onDenied: (call: DeniedCall) => void
}

const read = rolesFor('catalog.read')
const manage = rolesFor('catalog.manage')

/** Canales `catalog:*` (CA12, CA13): consulta para los dos roles, cambios e inactivos solo para administradores. */
export function createCatalogChannels(deps: CatalogChannelDeps) {
  const { queries, products, lists } = deps
  return [
    defineChannel({ name: 'catalog:search', access: read, input: SearchInput, handler: (input) => SearchResult.parse(queries.search(input)) }),
    defineChannel({
      name: 'catalog:search-inactive',
      access: manage,
      input: SearchInput,
      handler: (input) => SearchResult.parse(queries.search(input, { inactive: true }))
    }),
    defineChannel({
      name: 'catalog:get',
      access: read,
      input: ProductIdInput,
      handler: ({ productId }, { operationId, session }) => {
        const product = queries.get(productId)
        if (product && !product.active && !(session && manage.includes(session.role))) {
          // Para quien no administra, un inactivo no existe; el intento queda registrado (TM1).
          const channel = 'catalog:get'
          deps.logger.warn('access.denied', { operationId, actorId: session?.userId, context: { channel, reason: 'role' } })
          deps.onDenied({ channel, session, operationId, reason: 'role' })
          return GetProductResult.parse({ status: 'not-found' })
        }
        return GetProductResult.parse(product ? { status: 'ok', product } : { status: 'not-found' })
      }
    }),
    defineChannel({ name: 'catalog:options', access: read, input: Empty, handler: () => CatalogOptions.parse(queries.options()) }),
    defineChannel({ name: 'catalog:next-code', access: manage, input: Empty, handler: () => NextCode.parse({ code: queries.nextCode() }) }),
    defineChannel({
      name: 'catalog:create-product',
      access: manage,
      input: CreateProductInput,
      handler: (input, { operationId }) => CreateProductResult.parse(products.create(input, { operationId }))
    }),
    defineChannel({
      name: 'catalog:update-product',
      access: manage,
      input: UpdateProductInput,
      handler: (input, { operationId }) => UpdateProductResult.parse(products.update(input, { operationId }))
    }),
    defineChannel({
      name: 'catalog:set-active',
      access: manage,
      input: SetProductActiveInput,
      handler: (input, { operationId }) => SetProductActiveResult.parse(products.setActive(input, { operationId }))
    }),
    defineChannel({
      name: 'catalog:save-model',
      access: manage,
      input: SaveModelInput,
      handler: (input, { operationId }) => SaveModelResult.parse(lists.saveModel(input, { operationId }))
    }),
    defineChannel({
      name: 'catalog:delete-model',
      access: manage,
      input: DeleteModelInput,
      handler: (input, { operationId }) => DeleteListResult.parse(lists.deleteModel(input, { operationId }))
    }),
    defineChannel({
      name: 'catalog:save-category',
      access: manage,
      input: SaveCategoryInput,
      handler: (input, { operationId }) => SaveCategoryResult.parse(lists.saveCategory(input, { operationId }))
    }),
    defineChannel({
      name: 'catalog:delete-category',
      access: manage,
      input: DeleteCategoryInput,
      handler: (input, { operationId }) => DeleteListResult.parse(lists.deleteCategory(input, { operationId }))
    })
  ]
}
