import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { formatCents } from '@shared/domain/money'
import { quantityToInput } from '@shared/domain/quantity'
import { addPiece, changedText, chargedPrice, lineProblem, noteTotal, refreshNote, type NoteLine, type NotePiece, type PriceChange } from '@shared/domain/sales-rules'
import type { Api } from '@shared/ipc/channels'
import type { CatalogItem } from '@shared/schemas/catalog'
import type { CompleteSaleInput, CompleteSaleResult, SalePiece } from '@shared/schemas/sales'
import { call, failureText } from '../app/ipc'

export type NewPiece = Pick<CatalogItem, 'id' | 'code' | 'name' | 'unit' | 'priceCents' | 'costCents' | 'stockMilli' | 'active'>
const toPiece = ({ id, code, name, unit, priceCents, costCents, stockMilli, active }: NewPiece): NotePiece => ({ productId: id, code, name, unit, priceCents, costCents, stockMilli, active })

interface NoteState {
  /** Identifica la venta: confirmar dos veces la misma nota guarda una sola (CA6). */
  id: string
  lines: NoteLine[]
  /** Aviso que se queda a la vista: cambió un precio o la existencia. */
  warning: string
  /** Lo que se anuncia al agregar, quitar o cambiar una cantidad. */
  message: string
}
const empty = (): NoteState => ({ id: crypto.randomUUID(), lines: [], warning: '', message: '' })
const totalText = (lines: NoteLine[]) => `Total ${formatCents(noteTotal(lines))}.`

/**
 * La nota sin cobrar (008 CA1–CA3, CA7, CA8). Vive en el marco para sobrevivir al cambio de sección;
 * no se guarda: el main vuelve a leer precios y existencias al cobrar.
 */
export function useNote(api: Api) {
  const [state, setState] = useState(empty)
  /** Lo último, también antes del siguiente dibujo: dos clics seguidos suman dos. */
  const latest = useRef(state)
  const update = useCallback((next: NoteState) => {
    latest.current = next
    setState(next)
  }, [])

  // Cerrar la ventana con una nota sin cobrar no la pierde en silencio: el marco pregunta (CA8).
  const [closing, setClosing] = useState(false)
  useEffect(() => {
    const keep = (event: BeforeUnloadEvent) => {
      if (latest.current.lines.length === 0) return
      event.preventDefault()
      setClosing(true)
    }
    window.addEventListener('beforeunload', keep)
    return () => window.removeEventListener('beforeunload', keep)
  }, [])

  const actions = useMemo(() => {
    const change = (lines: NoteLine[], message: string) => update({ ...latest.current, lines, message })
    /** Aplica los datos de ahora a las piezas que se pidieron; dice qué precios cambiaron. */
    const apply = (pieces: SalePiece[], asked: ReadonlySet<string>): PriceChange[] => {
      const { lines } = latest.current
      const fresh = refreshNote(lines.filter((l) => asked.has(l.productId)), pieces)
      const byId = new Map(fresh.lines.map((l) => [l.productId, l]))
      update({
        ...latest.current,
        lines: lines.map((l) => byId.get(l.productId) ?? l),
        warning: fresh.priceChanges.length > 0 ? changedText(fresh.priceChanges) : latest.current.warning
      })
      return fresh.priceChanges
    }
    return {
      /** Agrega una pieza o suma a su renglón. Si no se puede, dice por qué. */
      add(item: NewPiece): { ok: boolean; text: string } {
        const added = addPiece(latest.current.lines, toPiece(item))
        if (!added.ok) return { ok: false, text: added.reason }
        const line = added.lines.find((l) => l.productId === item.id)!
        const text = `${item.name}: ${line.quantity} en la nota.`
        change(added.lines, `${text} ${totalText(added.lines)}`)
        return { ok: true, text }
      },
      setQuantity(productId: string, quantity: string) {
        const lines = latest.current.lines.map((l) => (l.productId === productId ? { ...l, quantity } : l))
        const line = lines.find((l) => l.productId === productId)
        change(lines, line && !lineProblem(line) ? totalText(lines) : '')
      },
      remove(productId: string) {
        const { lines } = latest.current
        const gone = lines.find((l) => l.productId === productId)
        const left = lines.filter((l) => l !== gone)
        if (left.length === 0) return update({ ...empty(), message: 'La nota está vacía.' })
        change(left, `${gone?.name ?? 'Pieza'}: ya no está en la nota. ${totalText(left)}`)
      },
      /** `null`: vuelve al precio del catálogo. */
      setPrice(productId: string, ownPriceCents: number | null) {
        const lines = latest.current.lines.map((l) => (l.productId === productId ? { ...l, ownPriceCents: ownPriceCents === l.priceCents ? null : ownPriceCents } : l))
        const line = lines.find((l) => l.productId === productId)!
        change(lines, `${line.name}: ${formatCents(chargedPrice(line))}. ${totalText(lines)}`)
      },
      clear: () => update(empty()),
      dismissWarning: () => update({ ...latest.current, warning: '' }),
      /** Vuelve a leer precio, costo y existencia de cada pieza. */
      async refresh(): Promise<{ failure?: string; changes: PriceChange[]; lines: NoteLine[] }> {
        const productIds = latest.current.lines.map((l) => l.productId)
        if (productIds.length === 0) return { changes: [], lines: [] }
        const result = await call(api.quoteSale({ productIds }))
        if (!result?.ok) return { failure: failureText(result), changes: [], lines: latest.current.lines }
        const changes = apply(result.data.pieces, new Set(productIds))
        return { changes, lines: latest.current.lines }
      },
      /** Cobra lo que se ve. Con otro precio en algún renglón va por el canal del administrador (CA7, CA11). */
      async save(payment: CompleteSaleInput['payment']): Promise<{ failure: string } | CompleteSaleResult> {
        const { id, lines } = latest.current
        const base = lines.map((l) => ({ productId: l.productId, quantity: l.quantity, seenPriceCents: l.priceCents }))
        const discounted = lines.some((l) => l.ownPriceCents !== null)
        const result = await call(
          discounted
            ? api.completeDiscountedSale({ id, lines: base.map((l, i) => ({ ...l, ...(lines[i]!.ownPriceCents === null ? {} : { priceCents: lines[i]!.ownPriceCents }) })), payment })
            : api.completeSale({ id, lines: base, payment })
        )
        if (!result?.ok) return { failure: failureText(result) }
        if (result.data.status === 'changed') {
          const changes = apply(result.data.pieces, new Set(lines.map((l) => l.productId)))
          if (changes.length === 0) update({ ...latest.current, warning: 'Cambió la existencia de una pieza. Corrige lo marcado y vuelve a cobrar.' })
        }
        return result.data
      }
    }
  }, [api, update])

  return useMemo(
    () => ({
      ...state,
      ...actions,
      /** Se pidió cerrar la ventana. */
      closing,
      stayOpen: () => setClosing(false),
      /** Cuánto hay en la nota de esta pieza, como se escribió. */
      quantityOf: (productId: string) => state.lines.find((l) => l.productId === productId)?.quantity
    }),
    [state, actions, closing]
  )
}
export type Note = ReturnType<typeof useNote>

export const SHORT_UNIT = { pieza: 'pza', litro: 'l', metro: 'm' } as const
/** «1.5 l», «2 pza»: cantidad de un renglón ya escrito. */
export const shortQuantity = (milli: number, unit: keyof typeof SHORT_UNIT) => `${quantityToInput(milli)} ${SHORT_UNIT[unit]}`
export const differentPieces = (n: number) => (n === 1 ? '1 pieza' : `${n} piezas distintas`)
