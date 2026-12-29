import type { ReactNode } from 'react'
import { compatibilitySummary, fitmentTexts } from '@shared/domain/fitment'
import { formatCents } from '@shared/domain/money'
import { pricePer, quantityToInput, unitName } from '@shared/domain/quantity'
import { MOVEMENT_NAMES } from '@shared/domain/stock-rules'
import type { CatalogItem } from '@shared/schemas/catalog'
import { shortDate } from '../stock/movement-history'
import { StockAmount } from '../stock/stock-amount'

export const pieceId = (id: string) => `pieza-${id}`

/** Un rango de años no se parte entre dos líneas (system.md). */
const unbroken = (text: string) =>
  text.split(/(\d{4}–\d{4})/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="nb">
        {part}
      </span>
    ) : (
      part
    )
  )

/** Encabezado discreto de las columnas; cada dato lleva además su nombre para el lector de pantalla. */
export function PieceColumns({ filtered }: { filtered: boolean }) {
  return (
    <div className="p-cols" aria-hidden="true">
      <span>Código</span>
      <span>Pieza</span>
      <span>Medida</span>
      <span>{filtered ? 'Años que le queda' : 'Le queda a'}</span>
      <span>Anaquel</span>
      <span>Hay</span>
      <span>Precio</span>
    </div>
  )
}

/**
 * Renglón de pieza (system.md): código, nombre, medida, compatibilidad, anaquel y precio en
 * columnas, con su existencia. El elegido lleva el filete y se abre con lo demás y sus acciones.
 */
export function PieceRow({
  item,
  modelId,
  checked,
  onSelect,
  onOpen,
  stockActions,
  children
}: {
  item: CatalogItem
  /** Moto del filtro: el renglón muestra solo sus años. */
  modelId?: string
  checked: boolean
  onSelect: () => void
  onOpen: () => void
  /** Vender, entrada y ajuste, separados de las acciones de gestión (`children`). */
  stockActions?: ReactNode
  children?: ReactNode
}) {
  const id = pieceId(item.id)
  const others = fitmentTexts(item.fitments.filter((f) => f.modelId !== modelId))
  const known = item.fitments.length > 0 || item.universal
  return (
    <li className={['p', checked && 'p--open', !item.active && 'p--off'].filter(Boolean).join(' ')}>
      <div className="p__line">
        <input
          type="radio"
          name="pieza"
          id={id}
          className="p__radio"
          checked={checked}
          aria-labelledby={`${id}-nombre`}
          aria-describedby={`${id}-datos`}
          onChange={onSelect}
          // Llegar con Tab también elige: el radio nativo solo lo hace con las flechas.
          onFocus={onSelect}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            if (!event.repeat) onOpen()
          }}
        />
        <div className="p__data" id={`${id}-datos`}>
          <span className="mono">
            <span className="sr-only">Código </span>
            {item.code}
          </span>
          <span>
            <span className="p__name" id={`${id}-nombre`}>
              {item.name}
            </span>
            <span className="p__sub small muted">
              {item.partNumber && (
                <>
                  <span className="mono">{item.partNumber}</span> ·{' '}
                </>
              )}
              {item.categoryName}
              {!item.active && ' · Inactivo'}
            </span>
          </span>
          <span className="mono p__cell">
            <span className="sr-only">Medida </span>
            {item.size ?? '—'}
          </span>
          <span className={`p__cell ${modelId && !item.universal ? 'mono' : 'small'}${known ? '' : ' muted'}`}>
            <span className="sr-only">Le queda a </span>
            {unbroken(compatibilitySummary(item, modelId))}
          </span>
          <span className="mono p__cell">
            <span className="sr-only">Anaquel </span>
            {item.location ?? '—'}
          </span>
          <StockAmount item={item} />
          <span className="p__price">
            <span className="mono">{formatCents(item.priceCents)}</span>
            {pricePer(item.unit) && <span className="p__per small muted"> {pricePer(item.unit)}</span>}
          </span>
        </div>
      </div>
      {checked && (
        <div className="p__body">
          <div className="small">
            {others.length > 0 && (
              <p>
                <strong>{modelId ? 'También le queda a' : 'Le queda a'}</strong> {others.join(' · ')}
              </p>
            )}
            <p className="muted">
              {item.minMilli !== null && (
                <>
                  Mínimo <span className="mono">{quantityToInput(item.minMilli)}</span> {unitName(item.minMilli, item.unit)} ·{' '}
                </>
              )}
              {item.costCents === null ? (
                'Sin costo'
              ) : (
                <>
                  Costo <span className="mono">{formatCents(item.costCents)}</span>
                </>
              )}
              {item.lastMovement && ` · Último movimiento: ${shortDate(item.lastMovement.at)}, ${MOVEMENT_NAMES[item.lastMovement.kind].toLowerCase()}`}
              {item.notes && ` · ${item.notes}`}
            </p>
          </div>
          <div className="p__acts">
            {stockActions && <div className="p__actions">{stockActions}</div>}
            <div className="p__actions">{children}</div>
          </div>
        </div>
      )}
    </li>
  )
}
