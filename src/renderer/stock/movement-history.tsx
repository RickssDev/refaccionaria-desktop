import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { formatCents } from '@shared/domain/money'
import { formatChange, quantityToInput } from '@shared/domain/quantity'
import { formatFolio } from '@shared/domain/sales-rules'
import { MOVEMENT_NAMES } from '@shared/domain/stock-rules'
import type { Api } from '@shared/ipc/channels'
import type { StockMovement } from '@shared/schemas/stock'
import { call, failureText } from '../app/ipc'
import { Button } from '../components/button'
import { AlertRegion } from '../components/notice'
import { useSingleRun } from '../components/use-single-run'

const day = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' })
const dayAndYear = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })
const hour = new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
/** «18 dic», con el año si no es el actual. */
export const shortDate = (ms: number): string => (new Date(ms).getFullYear() === new Date().getFullYear() ? day : dayAndYear).format(ms)

function Movement({ movement: m }: { movement: StockMovement }) {
  const before = m.beforeMilli === null ? null : quantityToInput(m.beforeMilli)
  const after = quantityToInput(m.afterMilli)
  return (
    <li className="mv__line" tabIndex={-1}>
      <span className="mono small">
        <span className="mv__part">{shortDate(m.occurredAt)}</span> <span className="mv__part muted">{hour.format(m.occurredAt)}</span>
      </span>
      <span>
        <strong>{MOVEMENT_NAMES[m.kind]}</strong>
        <span className="mv__facts small muted">
          <span>{m.actorName}</span>
          {m.costCents !== null && (
            <span>
              costo <span className="mono">{formatCents(m.costCents)}</span>
            </span>
          )}
          {m.saleFolio !== null && <span className="mono">{formatFolio(m.saleFolio)}</span>}
          {m.note && <span>«{m.note}»</span>}
        </span>
      </span>
      <span className="mono">{formatChange(m.changeMilli)}</span>
      <span>
        <span aria-hidden="true">
          {before === null ? 'sin contar' : <span className="mono">{before}</span>} → <span className="mono">{after}</span>
        </span>
        <span className="sr-only">{before === null ? `estaba sin contar, quedó ${after}` : `había ${before}, quedó ${after}`}</span>
      </span>
    </li>
  )
}

/** Movimientos de un producto (CA8), del más reciente al más antiguo. Para releerlos se cambia su `key`. */
export function MovementHistory({ api, productId, actions }: { api: Api; productId: string; actions?: ReactNode }) {
  const [movements, setMovements] = useState<StockMovement[] | null>(null)
  const [next, setNext] = useState<number | null>(null)
  const [alert, setAlert] = useState('')
  const titleId = useId()
  const list = useRef<HTMLUListElement>(null)
  const { run } = useSingleRun()
  /** Primer movimiento recién traído con «Ver más»: ahí sigue la lectura. */
  const focusAt = useRef<number | null>(null)

  const load = useCallback(
    async (before?: number) => {
      const result = await call(api.getStockHistory(before === undefined ? { productId } : { productId, before }))
      if (!result?.ok) return setAlert(failureText(result))
      setAlert('')
      setMovements((current) => (before === undefined ? result.data.movements : [...(current ?? []), ...result.data.movements]))
      setNext(result.data.next)
    },
    [api, productId]
  )
  useEffect(() => {
    void Promise.resolve().then(() => load())
  }, [load])
  useEffect(() => {
    if (focusAt.current === null) return
    const item = list.current?.children[focusAt.current]
    if (item instanceof HTMLElement) item.focus()
    focusAt.current = null
  }, [movements])

  return (
    <section className="mv" aria-labelledby={titleId} aria-busy={(movements === null && !alert) || undefined}>
      <div className="mv__head">
        <h2 id={titleId}>Movimientos</h2>
        {actions && <div className="p__actions">{actions}</div>}
      </div>
      <AlertRegion>{alert || undefined}</AlertRegion>
      {movements?.length === 0 && <p className="mv__empty muted">Aún no hay movimientos</p>}
      {movements && movements.length > 0 && (
        <>
          <div className="mv__cols" aria-hidden="true">
            <span>Fecha</span>
            <span>Qué pasó</span>
            <span>Cambio</span>
            <span>Había → quedó</span>
          </div>
          <ul className="r-list" ref={list} aria-labelledby={titleId}>
            {movements.map((m) => (
              <Movement key={m.seq} movement={m} />
            ))}
          </ul>
        </>
      )}
      {next !== null && (
        <div className="p-more">
          <Button
            variant="quiet"
            onClick={() =>
              void run(async () => {
                focusAt.current = movements?.length ?? 0
                await load(next)
              })
            }
          >
            Ver más
          </Button>
        </div>
      )}
    </section>
  )
}
