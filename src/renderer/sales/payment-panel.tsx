import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { centsToInput, formatCents } from '@shared/domain/money'
import { checkCash, formatFolio, METHOD_NAMES, operationProblem, PAYMENT_METHODS, type PaymentMethod } from '@shared/domain/sales-rules'
import type { CompleteSaleInput, CompleteSaleResult } from '@shared/schemas/sales'
import { Button } from '../components/button'
import { Field } from '../components/field'
import { AlertRegion } from '../components/notice'
import { useSingleRun } from '../components/use-single-run'

type Payment = CompleteSaleInput['payment']
export interface FinishedSale {
  folio: number
  totalCents: number
  changeCents: number | null
  operationNumber: string | null
}

/** Cobro (008 CA4–CA6): efectivo con su cambio, o tarjeta con el número de operación de la terminal. */
export function PaymentPanel({
  totalCents,
  onSave,
  onSaving,
  onDone,
  onChanged,
  onBack
}: {
  totalCents: number
  onSave: (payment: Payment) => Promise<{ failure: string } | CompleteSaleResult>
  /** Mientras se guarda no se cambia de sección. */
  onSaving: (saving: boolean) => void
  onDone: (sale: FinishedSale) => void
  /** Algo de la nota cambió: hay que verla antes de cobrar (CA8). */
  onChanged: () => void
  onBack: () => void
}) {
  const [method, setMethod] = useState<PaymentMethod>('efectivo')
  const [received, setReceived] = useState('')
  const [operation, setOperation] = useState('')
  const [error, setError] = useState('')
  const [alert, setAlert] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const { busy, run } = useSingleRun()
  useLayoutEffect(() => input.current?.focus(), [])

  const cash = checkCash(received, totalCents)
  const missing = !cash.ok && cash.missingCents !== undefined ? cash.missingCents : null
  const fail = (problem: string) => {
    setError(problem)
    input.current?.focus()
  }
  const edit = (set: (text: string) => void) => (text: string) => {
    set(text)
    setError('')
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problem = method === 'efectivo' ? (cash.ok ? undefined : cash.problem) : operationProblem(operation)
    if (problem) return fail(problem)
    void run(async () => {
      setAlert('')
      onSaving(true)
      const result = await onSave(method === 'efectivo' ? { method, received } : { method, operationNumber: operation })
      onSaving(false)
      if ('failure' in result) return setAlert(`${result.failure} La nota sigue aquí; no la cobres por otro lado.`)
      switch (result.status) {
        case 'ok':
          return onDone({ folio: result.folio, totalCents: result.totalCents, changeCents: result.changeCents, operationNumber: method === 'tarjeta' ? operation.trim() : null })
        case 'changed':
          return onChanged()
        case 'operation-used':
          return fail(`Ese número ya está en la venta ${formatFolio(result.folio)}. Revisa el comprobante.`)
        case 'already-saved':
          return setAlert('Esta nota ya se había guardado con otros datos. Búscala en «Ventas» antes de cobrarla otra vez.')
        case 'invalid':
          if (result.lines.length > 0) return onChanged()
          if (result.fields.total) return setAlert(result.fields.total)
          return fail(result.fields.received ?? result.fields.operationNumber ?? 'Revisa este dato.')
      }
    })
  }

  return (
    <form className="pay" aria-labelledby="cobro-titulo" onSubmit={submit} noValidate>
      <h1 id="cobro-titulo">Cobrar la nota</h1>
      <AlertRegion>{alert || undefined}</AlertRegion>
      <fieldset className="pay__how" disabled={busy}>
        <legend>¿Cómo paga?</legend>
        {PAYMENT_METHODS.map((m) => (
          <label key={m}>
            <input
              type="radio"
              name="forma-de-pago"
              checked={method === m}
              onChange={() => {
                setMethod(m)
                setError('')
              }}
            />
            {METHOD_NAMES[m]}
          </label>
        ))}
      </fieldset>
      <p className="pay__big">
        <span className="pay__label">{method === 'efectivo' ? 'Total' : 'Teclea en la terminal'}</span>
        <span className="mono">{formatCents(totalCents)}</span>
      </p>
      <div className="pay__pair">
        {method === 'efectivo' ? (
          <>
            <div className="pay__field">
              <Field key="efectivo" label="¿Con cuánto paga?" type="text" decimal value={received} onChange={edit(setReceived)} error={error} inputRef={input} readOnly={busy} />
              <Button
                variant="row"
                paused={busy}
                onClick={() => {
                  edit(setReceived)(centsToInput(totalCents))
                  input.current?.focus()
                }}
              >
                Paga exacto
              </Button>
            </div>
            <p className="pay__big" aria-live="polite" aria-atomic="true">
              <span className="pay__label">{missing === null ? 'Cambio' : 'Falta'}</span>
              <span className="mono">{missing !== null ? formatCents(missing) : cash.ok ? formatCents(cash.changeCents) : '—'}</span>
            </p>
          </>
        ) : (
          <Field
            key="tarjeta"
            label="Número de operación"
            type="text"
            mono
            numeric
            value={operation}
            onChange={edit(setOperation)}
            error={error}
            hint="Está en el comprobante de la terminal. No es el número de la tarjeta."
            inputRef={input}
            readOnly={busy}
          />
        )}
      </div>
      <div className="pay__do">
        <Button variant="quiet" paused={busy} onClick={onBack}>
          Volver a la nota
        </Button>
        <Button type="submit" busy={busy}>
          {method === 'efectivo' ? 'Confirmar cobro' : 'Registrar cobro'}
        </Button>
      </div>
    </form>
  )
}

/** Venta terminada (008 CA6): folio y, sobre todo, el cambio que hay que entregar. */
export function SaleDone({ sale, onSales, onNew }: { sale: FinishedSale; onSales: () => void; onNew: () => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])
  const { totalCents, changeCents, operationNumber } = sale
  return (
    <section className="pay" aria-labelledby="venta-titulo">
      <h1 id="venta-titulo" ref={title} tabIndex={-1}>
        Venta {formatFolio(sale.folio)} guardada
      </h1>
      <div className="pay__pair">
        <p className="pay__big">
          <span className="pay__label">{changeCents === null ? 'Cobrado con tarjeta' : changeCents === 0 ? 'Pago exacto, sin cambio' : 'Entrega de cambio'}</span>
          <span className="mono">{formatCents(changeCents || totalCents)}</span>
        </p>
        <dl className="sum">
          {changeCents === null ? (
            <div>
              <dt>Número de operación</dt>
              <dd className="mono">{operationNumber}</dd>
            </div>
          ) : (
            <div>
              <dt>Recibido en efectivo</dt>
              <dd className="mono">{formatCents(totalCents + changeCents)}</dd>
            </div>
          )}
          <div>
            <dt>Total</dt>
            <dd className="mono">{formatCents(totalCents)}</dd>
          </div>
        </dl>
      </div>
      <div className="pay__do">
        <Button variant="quiet" onClick={onSales}>
          Ver en Ventas
        </Button>
        <Button onClick={onNew}>Nueva nota</Button>
      </div>
    </section>
  )
}
