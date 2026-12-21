import type { ReactNode } from 'react'
import { compatibilitySummary, fitmentTexts } from '@shared/domain/fitment'
import { formatCents } from '@shared/domain/money'
import type { CatalogItem } from '@shared/schemas/catalog'

export const pieceId = (id: string) => `pieza-${id}`

/** Encabezado discreto de las columnas; cada dato lleva además su nombre para el lector de pantalla. */
export function PieceColumns({ filtered }: { filtered: boolean }) {
  return (
    <div className="p-cols" aria-hidden="true">
      <span>Código</span>
      <span>Pieza</span>
      <span>Medida</span>
      <span>{filtered ? 'Años que le queda' : 'Le queda a'}</span>
      <span>Anaquel</span>
      <span>Precio</span>
    </div>
  )
}

/**
 * Renglón de pieza (system.md): código, nombre, medida, compatibilidad, anaquel y precio en
 * columnas. El elegido lleva el filete y se abre con lo demás y sus acciones (`children`).
 */
export function PieceRow({
  item,
  modelId,
  checked,
  onSelect,
  onOpen,
  children
}: {
  item: CatalogItem
  /** Moto del filtro: el renglón muestra solo sus años. */
  modelId?: string
  checked: boolean
  onSelect: () => void
  onOpen: () => void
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
            {compatibilitySummary(item, modelId)}
          </span>
          <span className="mono p__cell">
            <span className="sr-only">Anaquel </span>
            {item.location ?? '—'}
          </span>
          <span className="mono p__price">{formatCents(item.priceCents)}</span>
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
              {item.costCents === null ? (
                'Sin costo'
              ) : (
                <>
                  Costo <span className="mono">{formatCents(item.costCents)}</span>
                </>
              )}
              {item.notes && ` · ${item.notes}`}
            </p>
          </div>
          <div className="p__actions">{children}</div>
        </div>
      )}
    </li>
  )
}
