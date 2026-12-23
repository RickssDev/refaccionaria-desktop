import { quantityToInput, unitName } from '@shared/domain/quantity'
import { isLowStock } from '@shared/domain/stock-rules'
import type { CatalogItem } from '@shared/schemas/catalog'

/** Existencia (system.md): cifra con su unidad, «Agotado» o «Sin contar»; por surtir se dice con texto (CA1, CA9). */
export function StockAmount({ item, titled }: { item: Pick<CatalogItem, 'active' | 'unit' | 'stockMilli' | 'minMilli'>; /** «Hay» a la vista; si no, solo para el lector de pantalla. */ titled?: boolean }) {
  const { unit, stockMilli } = item
  if (stockMilli === null) return <span className="stock muted">Sin contar</span>
  if (stockMilli === 0) return <span className="stock stock--out">Agotado</span>
  return (
    <span className="stock">
      <span className={titled ? 'small' : 'sr-only'}>Hay </span>
      <strong>{quantityToInput(stockMilli)}</strong> <span className="small">{unitName(stockMilli, unit)}</span>
      {item.active && isLowStock(item) && (
        <>
          {' '}
          <span className="stock__low small">Por surtir</span>
        </>
      )}
    </span>
  )
}
