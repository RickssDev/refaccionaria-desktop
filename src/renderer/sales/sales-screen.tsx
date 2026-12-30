import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { can, type Role } from '@shared/access/policy'
import { formatCents, formatSigned } from '@shared/domain/money'
import { CONDITION_NAMES, RETURN_NAMES, saleState, type ReturnKind } from '@shared/domain/returns-rules'
import { dateOf, formatFolio, METHOD_NAMES, parseSaleSearch } from '@shared/domain/sales-rules'
import type { Api } from '@shared/ipc/channels'
import type { ListCursor, Sale, SaleReturn, SalesEntry, SalesPage } from '@shared/schemas/sales'
import { call, failureText } from '../app/ipc'
import type { LeaveGuard } from '../catalog/product-form'
import { Button } from '../components/button'
import { Field } from '../components/field'
import { AlertRegion } from '../components/notice'
import { useSingleRun } from '../components/use-single-run'
import { ReturnScreen } from './return-screen'
import { shortQuantity } from './use-note'

const time = new Intl.DateTimeFormat('es-MX', { hour: 'numeric', minute: '2-digit', hour12: true })
const longDay = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })
const shortDay = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })
const dayMonth = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long' })
const fullDay = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
const localDay = (date: string) => new Date(`${date}T00:00`)
const counted = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const salesCount = (n: number) => counted(n, 'venta', 'ventas')
/** «el 22 de diciembre», con el año si es otro. */
const dayText = (date: string, today: string) => (date.slice(0, 4) === today.slice(0, 4) ? dayMonth : fullDay).format(localDay(date))
const saleId = (folio: number) => `venta-${folio}`
const entryId = (entry: SalesEntry) => (entry.kind === 'venta' ? saleId(entry.sale.folio) : `regreso-${entry.back.seq}`)
const backPieces = (lines: SaleReturn['lines']) => lines.map((l) => `${shortQuantity(l.quantityMilli, l.unit)} ${l.name}, ${CONDITION_NAMES[l.condition].toLowerCase()}`).join('; ')

/** Lo que se está viendo: un día (vacío = hoy) o una búsqueda en todos los días. */
type View = { day: string } | { search: string }

interface RowProps {
  id: string
  /** En una búsqueda puede ser de cualquier día. */
  dated: boolean
  open: boolean
  onOpen: () => void
}
function Row({ id, dated, open, onOpen, name, folio, at, who, method, state, amount, children }: RowProps & { name: string; folio: number; at: number; who: string; method: ReactNode; state: ReactNode; amount: string; children: ReactNode }) {
  return (
    <li className={open ? 'p p--open' : 'p'}>
      <div className="p__line">
        <input type="radio" name="venta" id={id} className="p__radio" aria-label={name} aria-describedby={`${id}-datos`} checked={open} onChange={onOpen} onFocus={onOpen} />
        <div className="s__data" id={`${id}-datos`}>
          <span className="mono">{formatFolio(folio)}</span>
          <span className="mono small">
            {dated && <>{shortDay.format(at)} </>}
            {time.format(at)}
          </span>
          <span>{who}</span>
          <span>{method}</span>
          <span>{state}</span>
          <span className="mono">{amount}</span>
        </div>
      </div>
      {open && <div className="sale">{children}</div>}
    </li>
  )
}

function SaleRow({ sale, onReturn, ...row }: RowProps & { sale: Sale; /** Solo quien puede cancelar y devolver (009 CA9). */ onReturn?: (kind: ReturnKind) => void }) {
  const state = saleState(sale.lines, sale.returns)
  const folio = formatFolio(sale.folio)
  return (
    <Row
      {...row}
      name={`Venta ${folio}`}
      folio={sale.folio}
      at={sale.occurredAt}
      who={sale.actorName}
      method={
        <>
          {METHOD_NAMES[sale.method]}
          {sale.operationNumber && (
            <>
              {' '}
              · <span className="mono">{sale.operationNumber}</span>
            </>
          )}
        </>
      }
      state={state && <span className={`tag ${state === 'Con devolución' ? 'tag--part' : 'tag--off'}`}>{state}</span>}
      amount={formatCents(sale.totalCents)}
    >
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
            <tr key={line.position}>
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
      {sale.returns.length > 0 && (
        <ul className="sale__back" aria-label="Lo que se devolvió">
          {sale.returns.map((back) => (
            <li key={back.seq}>
              <strong>{RETURN_NAMES[back.kind]}</strong> · {dateOf(back.occurredAt) !== dateOf(sale.occurredAt) && `${shortDay.format(back.occurredAt)} `}
              {time.format(back.occurredAt)} · {backPieces(back.lines)} · <span className="mono">{formatSigned(-back.totalCents)}</span> en efectivo
              {back.reason !== null && (
                <>
                  <br />
                  <span className="small muted">
                    {back.actorName} · «{back.reason}»
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {onReturn && (state === null || state === 'Con devolución') && (
        <div className="sale__do">
          {state === null && (
            <Button variant="row" onClick={() => onReturn('cancelacion')}>
              Cancelar venta
            </Button>
          )}
          <Button variant="row" onClick={() => onReturn('devolucion')}>
            Devolver piezas
          </Button>
        </div>
      )}
    </Row>
  )
}

/** Dinero que se regresó ese día, de una venta de ese día o de otro (009 CA7). */
function BackRow({ entry, onSale, ...row }: RowProps & { entry: Extract<SalesEntry, { kind: 'devolucion' }>; onSale: () => void }) {
  const { back, folio, soldAt } = entry
  const [soldOn, backOn] = [dateOf(soldAt), dateOf(back.occurredAt)]
  return (
    <Row {...row} name={`${RETURN_NAMES[back.kind]} de la venta ${formatFolio(folio)}`} folio={folio} at={back.occurredAt} who={back.actorName ?? ''} method="En efectivo" state={<strong>{RETURN_NAMES[back.kind]}</strong>} amount={formatSigned(-back.totalCents)}>
      {back.lines.map((line) => (
        <p key={line.position}>
          <strong>
            {shortQuantity(line.quantityMilli, line.unit)} {line.name}
          </strong>{' '}
          <span className="mono small muted">{line.code}</span>, {line.condition === 'buena' ? 'buena: volvió a la existencia.' : 'dañada: no volvió a la existencia.'}
        </p>
      ))}
      <p className="small muted">
        Motivo: «{back.reason}».{soldOn !== backOn && ` Es de una venta del ${dayText(soldOn, backOn)}.`}
      </p>
      <div className="sale__do">
        <Button variant="row" onClick={onSale}>
          Ver la venta {formatFolio(folio)}
        </Button>
      </div>
    </Row>
  )
}

/** Lo cobrado en el día y, si se regresó dinero, lo que queda (009 CA7). Todo lo regresado salió del efectivo. */
function Takings({ day }: { day: NonNullable<SalesPage['day']> }) {
  const back = day.returned?.cents ?? 0
  const rows = [
    { name: 'Efectivo', left: 'Queda en efectivo', cents: day.cashCents, back },
    { name: 'Tarjeta', left: 'Queda en tarjeta', cents: day.cardCents, back: 0 },
    { name: 'Total cobrado', left: 'Queda en total', cents: day.cashCents + day.cardCents, back }
  ]
  return (
    <dl className="takings">
      {rows.map((row) => (
        <div key={row.name}>
          <dt>{back > 0 ? row.left : row.name}</dt>
          <dd>
            {formatSigned(row.cents - row.back)}
            {back > 0 && (
              <span className="takings__sub">
                Cobrado <span className="mono">{formatCents(row.cents)}</span>
                {row.back > 0 && (
                  <>
                    {' '}
                    · Regresado <span className="mono">{formatSigned(-row.back)}</span>
                  </>
                )}
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Ventas (008 CA9, CA10; 009 CA7–CA9): las del día, lo que se regresó y lo que queda; el empleado solo ve las suyas de hoy. */
export function SalesScreen({ api, role, guard }: { api: Api; role: Role; guard: LeaveGuard }) {
  const all = can(role, 'sales.read-all')
  const canReturn = can(role, 'sales.return')
  const [view, setView] = useState<View>({ day: '' })
  /** Ventas a la vista, con la consulta que las dio: el título habla de lo que se ve. */
  const [shown, setShown] = useState<{ view: View; page: SalesPage; today: string } | null>(null)
  const [text, setText] = useState('')
  /** Se borró una parte del día: se espera el día completo sin cambiar lo que se ve. */
  const [dayBlank, setDayBlank] = useState(false)
  const [error, setError] = useState('')
  const [alert, setAlert] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  /** Mientras se cancela o devuelve, esta pantalla conserva su día o búsqueda para volver a lo mismo. */
  const [returning, setReturning] = useState<{ sale: Sale; kind: ReturnKind } | null>(null)
  const { run } = useSingleRun()
  const title = useRef<HTMLHeadingElement>(null)
  const input = useRef<HTMLInputElement>(null)
  /** Una respuesta de otra consulta es vieja y se descarta. */
  const turn = useRef(0)
  /** Fila que recibe el foco en cuanto se dibuje. */
  const focusOn = useRef<string | null>(null)

  /** `find`: se siguen trayendo filas hasta la que se busca, o hasta el final. Dice si se pudo leer. */
  const load = useCallback(
    async (asked: View, { previous = [], before, find }: { previous?: SalesEntry[]; before?: ListCursor; find?: string } = {}) => {
      const mine = ++turn.current
      let entries = previous
      let from = before
      for (;;) {
        const part = from ? { before: from } : {}
        const result = await call(!all ? api.getMySales(part) : 'search' in asked ? api.listSales({ search: asked.search }) : api.listSales({ ...(asked.day ? { day: asked.day } : {}), ...part }))
        if (mine !== turn.current) return true
        if (!result?.ok) {
          setAlert(failureText(result))
          return false
        }
        entries = [...entries, ...result.data.entries]
        const { next } = result.data
        if (find && next && !entries.some((entry) => entryId(entry) === find)) {
          from = next
          continue
        }
        if (previous.length > 0) focusOn.current = entries[previous.length] ? entryId(entries[previous.length]!) : null
        setAlert('')
        setShown({ view: asked, today: dateOf(Date.now()), page: { ...result.data, entries } })
        return true
      }
    },
    [api, all]
  )
  useEffect(() => {
    void Promise.resolve().then(() => load(view))
  }, [load, view])
  useEffect(() => title.current?.focus(), [])
  useEffect(() => {
    const id = focusOn.current
    // Todavía no llega la lista donde está esa fila.
    if (id === null || returning || (!shown && !alert)) return
    focusOn.current = null
    ;(document.getElementById(id) ?? title.current)?.focus()
  }, [shown, returning, alert])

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

  /** La venta, a la vista o buscándola: puede ser de otro día. */
  const showSale = (folio: number) => {
    const id = saleId(folio)
    const visible = document.getElementById(id)
    if (visible) return visible.focus()
    focusOn.current = id
    setText(formatFolio(folio))
    go({ search: formatFolio(folio) })
  }

  const page = shown?.page
  const day = page?.day ?? null
  const today = shown?.today ?? ''
  const heading = !all ? 'Mis ventas de hoy' : page && !day ? 'Venta buscada' : !day || day.date === today ? 'Ventas de hoy' : `Ventas del ${dayText(day.date, today)}`
  if (returning) {
    const { sale, kind } = returning
    const id = saleId(sale.folio)
    /** Pudo guardarse aunque la respuesta no llegara: se lee otra vez y, si no se puede, no queda la lista de antes. */
    const back = () =>
      void run(async () => {
        focusOn.current = id
        if (!(await load(view, { find: id }))) setShown(null)
        setReturning(null)
      })
    return (
      <ReturnScreen
        api={api}
        sale={sale}
        kind={kind}
        guard={guard}
        onBack={back}
        onShow={() => {
          setShown(null)
          setReturning(null)
          focusOn.current = id
          setText(formatFolio(sale.folio))
          go({ search: formatFolio(sale.folio) })
        }}
        onFinish={back}
      />
    )
  }
  const summary = day && [salesCount(day.count), day.returned?.cancellations && counted(day.returned.cancellations, 'cancelación', 'cancelaciones'), day.returned?.returns && counted(day.returned.returns, 'devolución', 'devoluciones'), longDay.format(localDay(day.date)).replace(',', '')]
  const rows = day && day.count + (day.returned?.cancellations ?? 0) + (day.returned?.returns ?? 0)
  return (
    <section className="nota nota--wide" aria-labelledby="ventas-titulo" aria-busy={(!page && !alert) || undefined}>
      <div className="nota__head">
        <div>
          <h1 id="ventas-titulo" ref={title} tabIndex={-1}>
            {heading}
          </h1>
          <p role="status" className="muted">
            {page && (summary ? summary.filter(Boolean).join(' · ') : page.entries.length > 0 ? salesCount(page.entries.length) : 'Ninguna venta tiene ese folio ni ese número de operación.')}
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
      {day && <Takings day={day} />}
      {all && (
        <form className="sale-tools" role="search" onSubmit={search} noValidate>
          <Field
            label="Día"
            type="date"
            value={'day' in view && !dayBlank ? view.day || today : ''}
            onChange={(value) => {
              setDayBlank(value === '')
              if (value === '') return
              setText('')
              go({ day: value })
            }}
            onBlur={() => setDayBlank(false)}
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
      {day && page?.entries.length === 0 && <p className="p-empty">No hay ventas este día</p>}
      {page && page.entries.length > 0 && (
        <fieldset className="choices-group">
          <legend className="sr-only">Elige una venta para ver sus piezas</legend>
          <div className="s-cols" aria-hidden="true">
            <span>Folio</span>
            <span>Hora</span>
            <span>Quién</span>
            <span>Forma</span>
            <span>Estado</span>
            <span>Importe</span>
          </div>
          <ul className="r-list">
            {page.entries.map((entry) => {
              const id = entryId(entry)
              const row = { id, dated: !day, open: id === selected, onOpen: () => setSelected(id) }
              return entry.kind === 'venta' ? (
                <SaleRow key={id} {...row} sale={entry.sale} onReturn={canReturn ? (kind) => setReturning({ sale: entry.sale, kind }) : undefined} />
              ) : (
                <BackRow key={id} {...row} entry={entry} onSale={() => showSale(entry.folio)} />
              )
            })}
          </ul>
        </fieldset>
      )}
      {page?.next && (
        <div className="p-more">
          <Button
            variant="quiet"
            onClick={() =>
              void run(async () => void (await load(shown!.view, { previous: page.entries, before: page.next! })))
            }
          >
            Ver más
          </Button>
          <span className="small muted">
            Se ven {page.entries.length} de {rows}
          </span>
        </div>
      )}
    </section>
  )
}
