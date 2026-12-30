import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { formatCents, formatSigned } from '@shared/domain/money'
import { parseQuantity, pricePer, quantityToInput } from '@shared/domain/quantity'
import { checkReturn, CONDITION_NAMES, CONDITIONS, draftRefund, isTouched, leftOf, reasonProblem, returnedOf, type Condition, type ReturnDraftLine, type ReturnKind, type ReturnProblems } from '@shared/domain/returns-rules'
import { formatFolio } from '@shared/domain/sales-rules'
import type { Api } from '@shared/ipc/channels'
import type { ReturnResult, Sale } from '@shared/schemas/sales'
import { call, failureText } from '../app/ipc'
import type { LeaveGuard } from '../catalog/product-form'
import { Button } from '../components/button'
import { Field } from '../components/field'
import { AlertRegion } from '../components/notice'
import { useSingleRun } from '../components/use-single-run'
import { SHORT_UNIT, shortQuantity } from './use-note'

const NO_PROBLEMS: ReturnProblems = { fields: {}, lines: [] }
const pieces = (lines: readonly { name: string; unit: Sale['lines'][number]['unit']; quantityMilli: number }[]) => lines.map((l) => `${shortQuantity(l.quantityMilli, l.unit)} ${l.name}`).join(', ')
type Done = Extract<ReturnResult, { status: 'ok' }> & { back: Sale['lines'] }

/** Cancelar una venta completa o devolver parte de ella (009 CA1–CA6, CA11). El dinero siempre se regresa en efectivo. */
export function ReturnScreen({
  api,
  sale,
  kind,
  guard,
  onBack,
  onShow,
  onFinish
}: {
  api: Api
  sale: Sale
  kind: ReturnKind
  guard: LeaveGuard
  /** Sin guardar nada. */
  onBack: () => void
  onShow: () => void
  onFinish: () => void
}) {
  const cancelling = kind === 'cancelacion'
  const [returned] = useState(() => sale.returns.flatMap((r) => r.lines))
  /** En una cancelación todo regresa y empieza como bueno (CA4); en una devolución no se supone nada. */
  const [lines, setLines] = useState<ReturnDraftLine[]>(() => sale.lines.map(({ position, quantityMilli }) => ({ position, quantity: cancelling ? quantityToInput(quantityMilli) : '', condition: cancelling ? 'buena' : null })))
  const [reason, setReason] = useState('')
  const [problems, setProblems] = useState(NO_PROBLEMS)
  const [alert, setAlert] = useState('')
  const [done, setDone] = useState<Done | null>(null)
  /** Identidad de esta captura: dos clics, o reintentar tras un fallo, no regresan el dinero dos veces (CA6). */
  const [id] = useState(() => crypto.randomUUID())
  const title = useRef<HTMLHeadingElement>(null)
  const reasonInput = useRef<HTMLInputElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const linesError = useId()
  const { busy, isRunning, run } = useSingleRun()

  useLayoutEffect(() => {
    if (cancelling || done) title.current?.focus()
    else form.current?.querySelector<HTMLInputElement>('.ret input')?.focus()
  }, [cancelling, done])
  const changed = !done && (reason !== '' || lines.some((line) => (cancelling ? line.condition !== 'buena' : isTouched(line))))
  const { watch } = guard
  useEffect(() => {
    watch(() => (isRunning() ? 'saving' : changed ? 'changed' : 'clean'))
    return () => watch(null)
  }, [watch, isRunning, changed])

  const edit = (position: number, part: Partial<ReturnDraftLine>) => {
    setLines((current) => current.map((line) => (line.position === position ? { ...line, ...part } : line)))
    setProblems(({ fields, lines }) => ({ fields: fields.reason ? { reason: fields.reason } : {}, lines: lines.filter((p) => p.position !== position) }))
  }
  const amounts = lines.filter(isTouched).map((line) => draftRefund(sale.lines.find((l) => l.position === line.position)!, returned, line.quantity))
  const refund = amounts.length === 0 || amounts.includes(null) ? null : amounts.reduce<number>((sum, cents) => sum + cents!, 0)

  function show(found: ReturnProblems) {
    setProblems(found)
    const first = lines.find((line) => found.lines.some((p) => p.position === line.position))
    const row = first ? form.current?.querySelector(`[data-position="${first.position}"]`) : found.fields.lines ? form.current?.querySelector('.ret') : null
    // Con la cantidad bien, lo que falta es decir cómo viene.
    const quantityFine = first && draftRefund(sale.lines.find((l) => l.position === first.position)!, returned, first.quantity) !== null
    const target = row?.querySelector<HTMLInputElement>(quantityFine ? 'input[type="radio"]' : 'input') ?? reasonInput.current
    target?.focus()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (cancelling) {
      const problem = reasonProblem(reason)
      if (problem) return show({ fields: { reason: problem }, lines: [] })
    } else {
      const checked = checkReturn({ lines, reason }, sale.lines, returned)
      if (!checked.ok) return show(checked)
    }
    void run(async () => {
      setAlert('')
      setProblems(NO_PROBLEMS)
      const back = lines.filter(isTouched).map((line) => ({ ...line, condition: line.condition! }))
      const result = await call(
        api.returnSale(
          cancelling ? { kind: 'cancelacion', id, folio: sale.folio, lines: back.map(({ position, condition }) => ({ position, condition })), reason } : { kind: 'devolucion', id, folio: sale.folio, lines: back, reason }
        )
      )
      if (!result?.ok) return setAlert(`${failureText(result)} No entregues el dinero todavía; lo que escribiste sigue aquí.`)
      switch (result.data.status) {
        case 'ok':
          return setDone({
            ...result.data,
            back: back.flatMap((line) => {
              const sold = sale.lines.find((l) => l.position === line.position)!
              const parsed = parseQuantity(line.quantity, sold.unit)
              return line.condition === 'buena' && parsed.ok ? [{ ...sold, quantityMilli: parsed.milli }] : []
            })
          })
        case 'invalid':
          return show(result.data)
        case 'has-returns':
          return setAlert('Esta venta ya tiene devoluciones, así que no se puede cancelar completa. Vuelve y usa «Devolver piezas» para lo que falta.')
        case 'already-saved':
          return setAlert('Esto ya se había guardado con otros datos. Búscalo en «Ventas» antes de regresar más dinero.')
      }
    })
  }

  const folio = formatFolio(sale.folio)
  if (done)
    return (
      <div className="counter">
        <section className="pay" aria-labelledby="regreso-titulo">
          <h1 id="regreso-titulo" ref={title} tabIndex={-1}>
            {cancelling ? `Venta ${folio} cancelada` : `Devolución de la venta ${folio} guardada`}
          </h1>
          <div className="pay__pair">
            <p className="pay__big">
              <span className="pay__label">Entrega en efectivo</span>
              <span className="mono">{formatCents(done.refundCents)}</span>
            </p>
            <dl className="sum">
              <div>
                <dt>Se cobró</dt>
                <dd className="mono">{formatCents(done.saleTotalCents)}</dd>
              </div>
              <div>
                <dt>Regresado en total</dt>
                <dd className="mono">{formatSigned(-done.returnedCents)}</dd>
              </div>
              <div>
                <dt>Queda cobrado</dt>
                <dd className="mono">{formatCents(done.saleTotalCents - done.returnedCents)}</dd>
              </div>
            </dl>
          </div>
          <p>{done.back.length > 0 ? `Volvió a la existencia: ${pieces(done.back)}.` : 'Nada volvió a la existencia.'}</p>
          <div className="pay__do">
            <Button variant="quiet" onClick={onShow}>
              Ver la venta
            </Button>
            <Button onClick={onFinish}>Volver a Ventas</Button>
          </div>
        </section>
      </div>
    )

  const before = sale.lines.map((line) => ({ ...line, quantityMilli: returnedOf(line.position, returned).quantityMilli })).filter((line) => line.quantityMilli > 0)
  return (
    <form className="counter" ref={form} aria-labelledby="regreso-titulo" onSubmit={submit} noValidate>
      <section className="pay" aria-labelledby="regreso-titulo">
        <h1 id="regreso-titulo" ref={title} tabIndex={-1}>
          {cancelling ? `Cancelar la venta ${folio}` : `Devolver piezas de la venta ${folio}`}
        </h1>
        <AlertRegion>{alert || undefined}</AlertRegion>
        <p className="muted small">
          {cancelling ? 'Regresan todas las piezas y todo el dinero. No se puede deshacer.' : `Escribe solo lo que regresa.${before.length > 0 ? ` Ya se devolvió antes: ${pieces(before)}.` : ''}`}
        </p>
        <div className="ret__table">
          <div className="ret__cols" aria-hidden="true">
            <span>Pieza</span>
            <span>{cancelling ? 'Regresa' : 'Cuánto regresa'}</span>
            <span>¿Cómo viene la pieza?</span>
            <span>Importe</span>
          </div>
          <ul className="ret">
            {sale.lines.map((sold, i) => {
              const draft = lines[i]!
              const left = leftOf(sold, returned)
              const problem = problems.lines.find((p) => p.position === sold.position)?.problem
              const errorId = `regreso-${sold.position}-error`
              const amount = isTouched(draft) ? draftRefund(sold, returned, draft.quantity) : null
              return (
                <li key={sold.position} data-position={sold.position} className={`ret__row${problem ? ' ret__row--bad' : !cancelling && amount !== null ? ' ret__row--in' : ''}`}>
                  <span>
                    <span className="line__name">{sold.name}</span>
                    <span className="line__sub">
                      <span className="mono">{sold.code}</span>
                      <span>
                        <span className="mono">{formatCents(sold.priceCents)}</span> {pricePer(sold.unit) ?? 'c/u'}
                      </span>
                    </span>
                  </span>
                  {left === 0 ? (
                    <span className="ret__none">Ya se devolvió</span>
                  ) : (
                    <>
                      {cancelling ? (
                        <span className="mono">{shortQuantity(sold.quantityMilli, sold.unit)}</span>
                      ) : (
                        <span className="ret__q">
                          <input
                            aria-label={`Cuánto regresa de ${sold.name}`}
                            aria-invalid={problem && amount === null ? true : undefined}
                            aria-describedby={`${errorId} regreso-${sold.position}-quedan ${linesError}`}
                            inputMode="decimal"
                            autoComplete="off"
                            value={draft.quantity}
                            readOnly={busy}
                            onChange={(event) => edit(sold.position, { quantity: event.target.value })}
                          />
                          <span className="small muted" id={`regreso-${sold.position}-quedan`}>
                            de <span className="mono">{quantityToInput(left)}</span> {SHORT_UNIT[sold.unit]}
                          </span>
                        </span>
                      )}
                      <fieldset className="cond" disabled={busy} aria-describedby={errorId}>
                        <legend className="sr-only">¿Cómo viene {sold.name}?</legend>
                        {CONDITIONS.map((condition: Condition) => (
                          <label key={condition}>
                            <input type="radio" name={`estado-${sold.position}`} checked={draft.condition === condition} onChange={() => edit(sold.position, { condition })} />
                            {CONDITION_NAMES[condition]}
                          </label>
                        ))}
                      </fieldset>
                      <span className="ret__amount">{amount === null ? '—' : formatCents(amount)}</span>
                      <p id={errorId} className="field__error" role="alert">
                        {problem ?? ''}
                      </p>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
          <p id={linesError} className="field__error" role="alert">
            {problems.fields.lines ?? ''}
          </p>
        </div>
        <p className="small muted">Buena: vuelve a la existencia. Dañada: queda anotada y no se vende.</p>
      </section>
      <section className="ticket" aria-labelledby="regreso-dinero">
        <div className="ticket__head">
          <h2 id="regreso-dinero">Dinero que se regresa</h2>
          <span className="mono">{folio}</span>
        </div>
        <div className="back">
          <p className="pay__big" aria-live="polite" aria-atomic="true">
            <span className="mono">{refund === null ? '—' : formatCents(refund)}</span>
          </p>
          <p>
            Se regresa <strong>en efectivo</strong>, {sale.method === 'tarjeta' ? 'aunque se pagó con tarjeta. No hagas el reembolso en la terminal.' : 'como se pagó.'}
          </p>
          <Field
            label="Motivo"
            type="text"
            value={reason}
            onChange={(text) => {
              setReason(text)
              setProblems((current) => ({ fields: current.fields.lines ? { lines: current.fields.lines } : {}, lines: current.lines }))
            }}
            error={problems.fields.reason}
            hint="Sin datos del cliente ni de su tarjeta."
            inputRef={reasonInput}
            readOnly={busy}
          />
          <div className="ticket__do">
            <Button variant="quiet" paused={busy} onClick={() => guard.leave(onBack)}>
              Volver
            </Button>
            <Button type="submit" busy={busy}>
              {cancelling ? 'Cancelar la venta' : 'Confirmar devolución'}
            </Button>
          </div>
        </div>
      </section>
    </form>
  )
}
