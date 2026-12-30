import { useState } from 'react'
import { leftCents, lostCents } from '@shared/domain/ledger-rules'
import { formatSigned } from '@shared/domain/money'
import type { Ledger } from '@shared/schemas/ledger'
import { Button } from '../components/button'
import { Dialog } from '../components/dialog'
import { shortQuantity } from '../sales/use-note'

/** Desde aquí el importe no cabe a todo tamaño en la hoja: «$100,000.00». */
const LONG = 11
const pieces = (n: number) => (n === 1 ? '1 pieza' : `${n} piezas`)

function Row({ name, cents, part }: { name: string; cents: number; part?: boolean }) {
  return (
    <div className={part ? 'bill__part' : undefined}>
      <dt>{name}</dt>
      <dd className="mono">{formatSigned(cents)}</dd>
    </div>
  )
}

/** Piezas que salieron sin costo en el periodo (CA7). */
function MissingDialog({ missing, onClose }: { missing: Ledger['missing']; onClose: () => void }) {
  return (
    <Dialog title="Piezas sin costo" describedBy="sin-costo-texto" onClose={onClose}>
      <p id="sin-costo-texto">Escribe su costo en «Catálogo» para que cuente en las próximas ventas. Lo ya vendido no cambia.</p>
      <ul className="l-miss">
        {missing.pieces.map((piece) => (
          <li key={piece.code}>
            <span>
              {piece.name} <span className="mono small muted">{piece.code}</span>
            </span>
            <span className="mono">{shortQuantity(piece.quantityMilli, piece.unit)}</span>
          </li>
        ))}
      </ul>
      {missing.count > missing.pieces.length && (
        <p className="small muted">
          Se ven {missing.pieces.length} de {missing.count}
        </p>
      )}
      <div className="form-actions">
        <Button onClick={onClose}>Cerrar</Button>
      </div>
    </Dialog>
  )
}

/** La cuenta del periodo (010 CA4, CA6, CA7): lo que entró, lo que se fue y lo que quedó. */
export function Bill({ ledger, range }: { ledger: Ledger; range: string }) {
  const { totals, missing } = ledger
  const [listing, setListing] = useState(false)
  const lost = lostCents(totals)
  const left = leftCents(totals)
  const amount = formatSigned(left)
  return (
    <section className="ticket" aria-labelledby="cuenta-titulo">
      <div className="ticket__head">
        <h2 id="cuenta-titulo">La cuenta</h2>
        <span className="small">{range}</span>
      </div>
      <dl className="bill">
        <Row name="Cobrado en ventas" cents={totals.soldCents} />
        <Row name="Otros ingresos" cents={totals.otherCents} />
        <Row name="Regresado a clientes" cents={-totals.returnedCents} />
        <Row name="Costo de lo vendido" cents={-totals.costCents} />
        <Row name="Piezas perdidas" cents={-lost} />
        {lost > 0 && (
          <>
            <Row part name="Dañadas en devolución" cents={-totals.damagedCents} />
            <Row part name="Merma o daño" cents={-totals.wasteCents} />
            <Row part name="Uso en el taller" cents={-totals.useCents} />
          </>
        )}
        <Row name="Gastos" cents={-totals.expensesCents} />
        <div className={left < 0 ? 'bill__left bill__left--lost' : 'bill__left'}>
          <dt>{left < 0 ? 'Se perdió' : 'Quedó'}</dt>
          <dd className={amount.length >= LONG ? 'mono bill__long' : 'mono'}>{amount}</dd>
        </div>
      </dl>
      {missing.count > 0 && (
        <div className="notice notice--warning">
          <p>Falta el costo de {pieces(missing.count)}. La cuenta real puede ser menor.</p>
          <Button variant="row" onClick={() => setListing(true)}>
            Ver cuáles son
          </Button>
        </div>
      )}
      <p className="small muted">No incluye sueldos.</p>
      <div className="ticket__end" />
      {listing && <MissingDialog missing={missing} onClose={() => setListing(false)} />}
    </section>
  )
}
