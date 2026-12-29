import { useEffect, useRef, useState, type ReactNode } from 'react'
import { formatCents } from '@shared/domain/money'
import { parseQuantity, pricePer } from '@shared/domain/quantity'
import { chargedPrice, lineCents, lineProblem, noteProblem, noteTotal, type NoteLine } from '@shared/domain/sales-rules'
import { Button } from '../components/button'
import { ConfirmDialog } from '../components/confirm-dialog'
import { differentPieces, shortQuantity, type Note } from './use-note'

const inputId = (productId: string) => `cantidad-${productId}`
const removeId = (productId: string) => `quitar-${productId}`
/** Lleva el foco al primer renglón con problema. */
export const focusProblem = (lines: readonly NoteLine[]) => {
  const bad = lines.find((l) => lineProblem(l))
  document.getElementById(bad ? inputId(bad.productId) : 'nota-cobrar')?.focus()
}

/** Precio por unidad; si el administrador fijó otro, el del catálogo va tachado (CA7). */
function Price({ line, editable }: { line: NoteLine; editable?: boolean }) {
  const charged = <span className={editable ? 'mono line__price' : 'mono'}>{formatCents(chargedPrice(line))}</span>
  return (
    <span>
      {line.ownPriceCents === null ? (
        charged
      ) : (
        <>
          <span className="sr-only">Antes </span>
          <s className="mono">{formatCents(line.priceCents)}</s> <span className="sr-only">ahora </span>
          <strong>{charged}</strong>
        </>
      )}{' '}
      {pricePer(line.unit) ?? 'c/u'}
    </span>
  )
}
function Piece({ line, editable }: { line: NoteLine; editable?: boolean }) {
  return (
    <>
      <span className="line__name">{line.name}</span>
      <span className="line__sub">
        <span className="mono">{line.code}</span>
        <Price line={line} editable={editable} />
      </span>
    </>
  )
}
const amountText = (line: NoteLine) => {
  const cents = lineCents(line)
  return cents === null ? '—' : formatCents(cents)
}

function Ticket({ aside, lines, children }: { aside?: ReactNode; lines: ReactNode; children?: ReactNode }) {
  return (
    <section className="ticket" aria-labelledby="nota-titulo">
      <div className="ticket__head">
        <h2 id="nota-titulo">Nota</h2>
        {aside}
      </div>
      {lines}
      {children}
    </section>
  )
}
const Total = ({ cents }: { cents: number }) => (
  <div className="ticket__total">
    <span>Total</span>
    <span className="mono">{formatCents(cents)}</span>
  </div>
)

/** La nota mientras se cobra o ya cobrada: solo se lee. */
export function ReadOnlyNote({ lines, totalCents, folio }: { lines: readonly NoteLine[]; totalCents: number; folio?: string }) {
  return (
    <Ticket
      aside={folio ? <span className="mono">{folio}</span> : <span className="muted small">{differentPieces(lines.length)}</span>}
      lines={
        <ul className="ticket__lines" tabIndex={0} aria-label="Piezas de la nota">
          {lines.map((line) => {
            const quantity = parseQuantity(line.quantity, line.unit)
            return (
              <li key={line.productId} className="line line--read">
                <span className="mono">{quantity.ok ? shortQuantity(quantity.milli, line.unit) : line.quantity}</span>
                <span>
                  <Piece line={line} />
                </span>
                <span className="line__amount">{amountText(line)}</span>
              </li>
            )
          })}
        </ul>
      }
    >
      <Total cents={totalCents} />
      <div className="ticket__end" />
    </Ticket>
  )
}

/** Nota (system.md, 008 CA1–CA3, CA7): cantidades editables, total fijo y «Cobrar». */
export function NoteSheet({ note, checking, onPrice, onPay, onEmpty }: { note: Note; checking: boolean; /** Solo para quien puede cambiar precios. */ onPrice?: (line: NoteLine) => void; onPay: () => void; /** Ya no queda ninguna pieza: el foco vuelve a buscar. */ onEmpty: () => void }) {
  const { lines } = note
  const [asking, setAsking] = useState(false)
  const problem = noteProblem(lines)
  // Al quitar un renglón, el foco va al que ocupa su lugar.
  const focusAt = useRef<number | null>(null)
  useEffect(() => {
    if (focusAt.current === null) return
    const next = lines[Math.min(focusAt.current, lines.length - 1)]
    focusAt.current = null
    if (next) document.getElementById(removeId(next.productId))?.focus()
    else onEmpty()
  }, [lines, onEmpty])

  return (
    <>
      <Ticket
        aside={lines.length > 0 && <span className="muted small">{differentPieces(lines.length)}</span>}
        lines={
          lines.length === 0 ? (
            <div className="ticket__empty">
              <strong>La nota está vacía</strong>
              <span className="muted">Busca una pieza y pulsa «Agregar».</span>
            </div>
          ) : (
            <ul className="ticket__lines" tabIndex={0} aria-label="Piezas de la nota">
              {lines.map((line, i) => {
                const bad = lineProblem(line)
                const errorId = `${inputId(line.productId)}-error`
                return (
                  <li key={line.productId} className={bad ? 'line line--bad' : 'line'}>
                    <input
                      id={inputId(line.productId)}
                      aria-label={`Cantidad de ${line.name}`}
                      inputMode={line.unit === 'pieza' ? 'numeric' : 'decimal'}
                      autoComplete="off"
                      maxLength={20}
                      value={line.quantity}
                      aria-invalid={bad ? true : undefined}
                      aria-describedby={errorId}
                      onFocus={(event) => event.target.select()}
                      onChange={(event) => note.setQuantity(line.productId, event.target.value)}
                    />
                    {onPrice ? (
                      <button type="button" className="line__info" onClick={() => onPrice(line)}>
                        <span className="sr-only">Cambiar el precio de </span>
                        <Piece line={line} editable />
                      </button>
                    ) : (
                      <span>
                        <Piece line={line} />
                      </span>
                    )}
                    <span className="line__amount">{amountText(line)}</span>
                    <button
                      type="button"
                      id={removeId(line.productId)}
                      className="line__x"
                      aria-label={`Quitar ${line.name}`}
                      onClick={() => {
                        focusAt.current = i
                        note.remove(line.productId)
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true" focusable="false">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                    <p id={errorId} className="field__error" role="alert">
                      {bad ?? ''}
                    </p>
                  </li>
                )
              })}
            </ul>
          )
        }
      >
        <Total cents={noteTotal(lines)} />
        {lines.length > 0 && problem && !lines.some(lineProblem) && (
          <p className="field__error" role="alert">
            {problem}
          </p>
        )}
        <div className="ticket__do">
          <Button variant="quiet" disabled={lines.length === 0} onClick={() => setAsking(true)}>
            Vaciar
          </Button>
          <Button id="nota-cobrar" disabled={lines.length === 0} busy={checking} onClick={onPay}>
            Cobrar
          </Button>
        </div>
      </Ticket>
      {asking && (
        <ConfirmDialog
          title="¿Vaciar la nota?"
          confirm="Vaciar"
          cancel="Conservar"
          safe
          onClose={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false)
            note.clear()
            // El diálogo devuelve el foco a «Vaciar», que ya no actúa.
            setTimeout(onEmpty)
          }}
        >
          <p>Se quitan las piezas y los precios que cambiaste. No se cobra nada.</p>
        </ConfirmDialog>
      )}
    </>
  )
}
