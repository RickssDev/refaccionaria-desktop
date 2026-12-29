import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { can, type Role } from '@shared/access/policy'
import { formatCents } from '@shared/domain/money'
import { dateOf, formatFolio, METHOD_NAMES, parseSaleSearch } from '@shared/domain/sales-rules'
import type { Api } from '@shared/ipc/channels'
import type { Sale, SalesPage } from '@shared/schemas/sales'
import { call, failureText } from '../app/ipc'
import { Button } from '../components/button'
import { Field } from '../components/field'
import { AlertRegion } from '../components/notice'
import { useSingleRun } from '../components/use-single-run'
import { shortQuantity } from './use-note'

const time = new Intl.DateTimeFormat('es-MX', { hour: 'numeric', minute: '2-digit', hour12: true })
const longDay = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })
const shortDay = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })
const dayMonth = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long' })
const fullDay = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
const localDay = (date: string) => new Date(`${date}T00:00`)
const salesCount = (n: number) => (n === 1 ? '1 venta' : `${n} ventas`)

/** Lo que se está viendo: un día (vacío = hoy) o una búsqueda en todos los días. */
type View = { day: string } | { search: string }

function SaleRow({ sale, dated, open, onOpen }: { sale: Sale; /** En una búsqueda puede ser de cualquier día. */ dated: boolean; open: boolean; onOpen: () => void }) {
  const id = `venta-${sale.folio}`
  return (
    <li className={open ? 'p p--open' : 'p'}>
      <div className="p__line">
        <input type="radio" name="venta" id={id} className="p__radio" aria-label={`Venta ${formatFolio(sale.folio)}`} aria-describedby={`${id}-datos`} checked={open} onChange={onOpen} onFocus={onOpen} />
        <div className="s__data" id={`${id}-datos`}>
          <span className="mono">{formatFolio(sale.folio)}</span>
          <span className="mono small">
            {dated && <>{shortDay.format(sale.occurredAt)} </>}
            {time.format(sale.occurredAt)}
          </span>
          <span>{sale.actorName}</span>
          <span>
            {METHOD_NAMES[sale.method]}
            {sale.operationNumber && (
              <>
                {' '}
                · <span className="mono">{sale.operationNumber}</span>
              </>
            )}
          </span>
          <span className="mono">{formatCents(sale.totalCents)}</span>
        </div>
      </div>
      {open && (
        <div className="sale">
          <table aria-label={`Piezas de la venta ${formatFolio(sale.folio)}`}>
            <thead>
              <tr>
                <th scope="col">Cantidad</th>
                <th scope="col">Pieza</th>
                <th scope="col">Precio</th>
                <th scope="col">Importe</th>
              </tr>
            </thead>
            <tbody>
              {sale.lines.map((line) => (
                <tr key={line.code}>
                  <td className="mono">{shortQuantity(line.quantityMilli, line.unit)}</td>
                  <td>
                    {line.name} <span className="mono small muted">{line.code}</span>
                  </td>
                  <td className="mono">
                    {line.priceCents !== line.listPriceCents && (
                      <>
                        <span className="sr-only">En el catálogo </span>
                        <s className="muted">{formatCents(line.listPriceCents)}</s> <span className="sr-only">se cobró </span>
                      </>
                    )}
                    {formatCents(line.priceCents)}
                  </td>
                  <td className="mono">{formatCents(line.amountCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {sale.receivedCents !== null && (
            <p className="small muted">
              Pagó con <span className="mono">{formatCents(sale.receivedCents)}</span> · cambio <span className="mono">{formatCents(sale.receivedCents - sale.totalCents)}</span>
            </p>
          )}
        </div>
      )}
    </li>
  )
}

/** Ventas (008 CA9, CA10): las del día con lo cobrado; el empleado solo ve las suyas de hoy. */
export function SalesScreen({ api, role }: { api: Api; role: Role }) {
  const all = can(role, 'sales.read-all')
  const [view, setView] = useState<View>({ day: '' })
  /** Ventas a la vista, con la consulta que las dio: el título habla de lo que se ve. */
  const [shown, setShown] = useState<{ view: View; page: SalesPage; today: string } | null>(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [alert, setAlert] = useState('')
  const [selected, setSelected] = useState<number | null>(null)
  const { run } = useSingleRun()
  const title = useRef<HTMLHeadingElement>(null)
  const input = useRef<HTMLInputElement>(null)
  /** Una respuesta de otra consulta es vieja y se descarta. */
  const turn = useRef(0)
  /** Posición de la primera venta recién traída con «Ver más». */
  const focusAt = useRef<number | null>(null)

  const load = useCallback(
    async (asked: View, previous: Sale[] = [], before?: number) => {
      const mine = ++turn.current
      const from = before === undefined ? {} : { before }
      const result = await call(!all ? api.getMySales(from) : 'search' in asked ? api.listSales({ search: asked.search }) : api.listSales({ ...(asked.day ? { day: asked.day } : {}), ...from }))
      if (mine !== turn.current) return
      if (!result?.ok) return setAlert(failureText(result))
      setAlert('')
      setShown({ view: asked, today: dateOf(Date.now()), page: { ...result.data, sales: [...previous, ...result.data.sales] } })
    },
    [api, all]
  )
  useEffect(() => {
    void Promise.resolve().then(() => load(view))
  }, [load, view])
  useEffect(() => title.current?.focus(), [])
  useEffect(() => {
    if (focusAt.current === null) return
    const next = shown?.page.sales[focusAt.current]
    focusAt.current = null
    if (next) document.getElementById(`venta-${next.folio}`)?.focus()
  }, [shown])

  const go = (next: View) => {
    setSelected(null)
    setError('')
    setView(next)
  }
  const search = (event: FormEvent) => {
    event.preventDefault()
    if (!parseSaleSearch(text)) {
      setError('Escribe un folio, como F-000124, o el número de operación.')
      return input.current?.focus()
    }
    go({ search: text })
  }

  const page = shown?.page
  const day = page?.day ?? null
  const today = shown?.today ?? ''
  const heading = !all ? 'Mis ventas de hoy' : page && !day ? 'Venta buscada' : !day || day.date === today ? 'Ventas de hoy' : `Ventas del ${(day.date.slice(0, 4) === today.slice(0, 4) ? dayMonth : fullDay).format(localDay(day.date))}`
  return (
    <section className="nota nota--wide" aria-labelledby="ventas-titulo" aria-busy={(!page && !alert) || undefined}>
      <div className="nota__head">
        <div>
          <h1 id="ventas-titulo" ref={title} tabIndex={-1}>
            {heading}
          </h1>
          <p role="status" className="muted">
            {page && (day ? `${salesCount(day.count)} · ${longDay.format(localDay(day.date)).replace(',', '')}` : page.sales.length > 0 ? salesCount(page.sales.length) : 'Ninguna venta tiene ese folio ni ese número de operación.')}
          </p>
        </div>
        {page && !day && (
          <Button
            variant="quiet"
            onClick={() => {
              setText('')
              go({ day: '' })
            }}
          >
            Ver las de hoy
          </Button>
        )}
      </div>
      <AlertRegion>{alert || undefined}</AlertRegion>
      {day && (
        <dl className="takings">
          <div>
            <dt>Efectivo</dt>
            <dd>{formatCents(day.cashCents)}</dd>
          </div>
          <div>
            <dt>Tarjeta</dt>
            <dd>{formatCents(day.cardCents)}</dd>
          </div>
          <div>
            <dt>Total cobrado</dt>
            <dd>{formatCents(day.cashCents + day.cardCents)}</dd>
          </div>
        </dl>
      )}
      {all && (
        <form className="sale-tools" role="search" onSubmit={search} noValidate>
          <Field
            label="Día"
            type="date"
            value={'day' in view ? view.day || today : ''}
            onChange={(value) => {
              setText('')
              go({ day: value })
            }}
          />
          <Field
            label="Buscar por folio o número de operación, en cualquier día"
            type="text"
            mono
            value={text}
            onChange={(value) => {
              setText(value)
              setError('')
            }}
            error={error}
            inputRef={input}
          />
          <Button type="submit" variant="secondary">
            Buscar
          </Button>
        </form>
      )}
      {day?.count === 0 && <p className="p-empty">No hay ventas este día</p>}
      {page && page.sales.length > 0 && (
        <fieldset className="choices-group">
          <legend className="sr-only">Elige una venta para ver sus piezas</legend>
          <div className="s-cols" aria-hidden="true">
            <span>Folio</span>
            <span>Hora</span>
            <span>Vendió</span>
            <span>Pago</span>
            <span>Total</span>
          </div>
          <ul className="r-list">
            {page.sales.map((sale) => (
              <SaleRow key={sale.folio} sale={sale} dated={!day} open={sale.folio === selected} onOpen={() => setSelected(sale.folio)} />
            ))}
          </ul>
        </fieldset>
      )}
      {page?.next && (
        <div className="p-more">
          <Button
            variant="quiet"
            onClick={() =>
              void run(async () => {
                focusAt.current = page.sales.length
                await load(shown!.view, page.sales, page.next!)
              })
            }
          >
            Ver más
          </Button>
          <span className="small muted">
            Se ven {page.sales.length} de {day?.count}
          </span>
        </div>
      )}
    </section>
  )
}
