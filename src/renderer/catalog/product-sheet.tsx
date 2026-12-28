import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { fitmentTexts } from '@shared/domain/fitment'
import { formatCents } from '@shared/domain/money'
import { formatQuantity, pricePer, quantityToInput, unitName } from '@shared/domain/quantity'
import type { Api } from '@shared/ipc/channels'
import type { Product } from '@shared/schemas/catalog'
import { call, failureText } from '../app/ipc'
import { Button } from '../components/button'
import { ConfirmDialog } from '../components/confirm-dialog'
import { AlertRegion, StatusRegion } from '../components/notice'
import { useShortcuts } from '../components/use-shortcuts'
import { MovementHistory } from '../stock/movement-history'
import { StockAmount } from '../stock/stock-amount'

/** Ficha de un producto (003 CA4, CA11; 004 CA1, CA8): todos sus datos y su existencia; el administrador ve sus movimientos y lo desactiva o reactiva. */
export function ProductSheet({
  api,
  productId,
  manage,
  notice,
  onBack,
  onEdit,
  onDuplicate,
  onMove,
  onChanged
}: {
  api: Api
  productId: string
  manage: boolean
  /** Lo que acaba de pasar, p. ej. «Producto guardado.» */
  notice?: string
  onBack: () => void
  onEdit: () => void
  onDuplicate: () => void
  /** Abre la captura de una entrada o de un ajuste. */
  onMove: (kind: 'entrada' | 'conteo') => void
  /** Cambió algo que la lista debe volver a leer. */
  onChanged: () => void
}) {
  const [product, setProduct] = useState<Product | null>(null)
  const [asking, setAsking] = useState(false)
  const [status, setStatus] = useState('')
  const [alert, setAlert] = useState('')
  const titleRef = useRef<HTMLHeadingElement>(null)
  const loaded = product !== null

  const load = useCallback(async () => {
    const result = await call(api.getProduct({ productId }))
    if (!result?.ok) return setAlert(failureText(result))
    if (result.data.status === 'not-found') return setAlert('Ese producto ya no está en el catálogo.')
    setProduct(result.data.product)
  }, [api, productId])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  // El aviso entra después de montar su región: así el lector de pantalla lo anuncia.
  useEffect(() => {
    if (!loaded) return
    titleRef.current?.focus()
    if (notice) void Promise.resolve().then(() => setStatus(notice))
  }, [loaded, notice])

  async function setActive(active: boolean) {
    setAsking(false)
    setStatus('')
    const result = await call(api.setProductActive({ productId, active }))
    if (!result?.ok) return setAlert(failureText(result))
    setAlert('')
    onChanged()
    await load()
    setStatus(active ? 'Producto reactivado.' : 'Producto desactivado. Lo encuentras en «Ver inactivos».')
    titleRef.current?.focus()
  }

  const editable = manage && product?.active === true
  useShortcuts({
    Escape: onBack,
    'Alt+E': editable ? onEdit : undefined,
    'Ctrl+D': editable ? onDuplicate : undefined,
    F7: editable ? () => onMove('entrada') : undefined,
    F8: editable ? () => onMove('conteo') : undefined,
    'Alt+D': editable ? () => setAsking(true) : undefined,
    'Alt+R': manage && product?.active === false ? () => void setActive(true) : undefined
  })

  const data: [label: string, value: ReactNode, mono?: boolean][] = product
    ? [
        ['Código', product.code, true],
        ['Nº de parte', product.partNumber, true],
        ['Categoría', product.categoryName],
        ['Marca de la pieza', product.brand],
        ['Medida', product.size, true],
        ['Anaquel', product.location, true],
        ['Mínimo', product.minMilli === null ? null : (
          <>
            <span className="mono">{quantityToInput(product.minMilli)}</span> {unitName(product.minMilli, product.unit)}
          </>
        )],
        ['Costo', product.costCents === null ? 'Sin costo' : formatCents(product.costCents), product.costCents !== null],
        ['Notas', product.notes]
      ]
    : []
  const vehicles = product ? fitmentTexts(product.fitments) : []

  return (
    <section className="nota nota--wide" aria-labelledby="ficha-titulo" aria-busy={(!loaded && !alert) || undefined}>
      <div className="nota__head">
        <h1 id="ficha-titulo" ref={titleRef} tabIndex={-1} className="ficha__name">
          {product?.name ?? (alert ? 'Producto' : '')}
        </h1>
        {product && (
          <div className="ficha__figures">
            <p>
              <StockAmount item={product} titled />
            </p>
            <p>
              <span className="sr-only">Precio </span>
              <span className="ficha__price mono">{formatCents(product.priceCents)}</span>
              {pricePer(product.unit) && <span className="small muted"> {pricePer(product.unit)}</span>}
            </p>
          </div>
        )}
      </div>
      {product && !product.active && <p className="nota__sub">Inactivo: no aparece en el catálogo ni en las búsquedas.</p>}
      <StatusRegion tone="success">{status || undefined}</StatusRegion>
      <AlertRegion>{alert || undefined}</AlertRegion>
      {product && (
        <div className="two">
          <dl className="data">
            {data.map(([label, value, mono]) => (
              <div key={label} className="data__row">
                <dt>{label}</dt>
                <dd className={value === null ? 'muted' : mono ? 'mono' : undefined}>{value ?? '—'}</dd>
              </div>
            ))}
          </dl>
          <div>
            <h2 className="two__title">Le queda a</h2>
            {product.universal && <p>Universal: sirve en cualquier moto o cuatrimoto. Confirma la medida.</p>}
            {!product.universal && vehicles.length === 0 && <p className="muted">Compatibilidad sin registrar</p>}
            {vehicles.length > 0 && (
              <ul className="r-list vehicles">
                {vehicles.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      <div className="end">
        <Button variant="quiet" shortcut="Esc" onClick={onBack}>
          Volver
        </Button>
        {editable && (
          <>
            <Button variant="quiet" danger shortcut="Alt+D" onClick={() => setAsking(true)}>
              Desactivar
            </Button>
            <Button variant="secondary" shortcut="Ctrl+D" onClick={onDuplicate}>
              Duplicar
            </Button>
            <Button shortcut="Alt+E" onClick={onEdit}>
              Editar
            </Button>
          </>
        )}
        {manage && product && !product.active && (
          <Button shortcut="Alt+R" onClick={() => void setActive(true)}>
            Reactivar
          </Button>
        )}
      </div>
      {manage && product && (
        <MovementHistory
          api={api}
          productId={productId}
          actions={
            editable && (
              <>
                <Button variant="stock" shortcut="F7" onClick={() => onMove('entrada')}>
                  Entrada
                </Button>
                <Button variant="stock" shortcut="F8" onClick={() => onMove('conteo')}>
                  Ajuste
                </Button>
              </>
            )
          }
        />
      )}
      {asking && product && (
        <ConfirmDialog title={`¿Desactivar ${product.name}?`} confirm="Desactivar" danger onConfirm={() => void setActive(false)} onClose={() => setAsking(false)}>
          {product.stockMilli !== null && product.stockMilli > 0 && (
            <p>
              <strong>
                {product.stockMilli === 1000 ? 'Queda' : 'Quedan'} {formatQuantity(product.stockMilli, product.unit)}.
              </strong>{' '}
              La existencia y sus movimientos se conservan.
            </p>
          )}
          <p>Dejará de aparecer en el catálogo y en las búsquedas. Conserva sus datos y puedes reactivarlo cuando quieras.</p>
        </ConfirmDialog>
      )}
    </section>
  )
}
