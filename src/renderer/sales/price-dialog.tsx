import { useEffect, useRef, useState, type FormEvent } from 'react'
import { centsToInput, formatCents, parseCents } from '@shared/domain/money'
import { pricePer } from '@shared/domain/quantity'
import { chargedPrice, ownPriceProblem, type NoteLine } from '@shared/domain/sales-rules'
import { Button } from '../components/button'
import { Dialog } from '../components/dialog'
import { Field } from '../components/field'

/** Otro precio solo para esta venta (008 CA7): el catálogo no cambia. */
export function PriceDialog({ line, onSave, onClose }: { line: NoteLine; onSave: (cents: number | null) => void; onClose: () => void }) {
  const [price, setPrice] = useState(() => centsToInput(chargedPrice(line)))
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])
  const parsed = parseCents(price)
  const { costCents } = line
  const below = parsed.ok && parsed.cents > 0 && costCents !== null && parsed.cents < costCents
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problem = ownPriceProblem(price)
    if (problem || !parsed.ok) {
      setError(problem ?? '')
      return input.current?.focus()
    }
    onSave(parsed.cents)
  }
  return (
    <Dialog title={`Cambiar el precio de ${line.name}`} describedBy="precio-catalogo" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p id="precio-catalogo">
          Solo para esta venta. En el catálogo cuesta <span className="mono">{formatCents(line.priceCents)}</span>
          {pricePer(line.unit) && ` ${pricePer(line.unit)}`}.
        </p>
        <Field
          label="Precio en esta venta"
          type="text"
          mono
          value={price}
          onChange={(text) => {
            setPrice(text)
            setError('')
          }}
          error={error}
          warning={below ? `Queda por debajo de lo que costó: ${formatCents(costCents)}.` : ''}
          inputRef={input}
        />
        <div className="form-actions">
          <Button variant="quiet" onClick={onClose}>
            Cancelar
          </Button>
          {line.ownPriceCents !== null && (
            <Button variant="secondary" onClick={() => onSave(null)}>
              Usar el del catálogo
            </Button>
          )}
          <Button type="submit">Cambiar precio</Button>
        </div>
      </form>
    </Dialog>
  )
}
