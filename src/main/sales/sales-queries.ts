import type { DatabaseSync } from 'node:sqlite'
import { PAGE_SIZE } from '@shared/domain/catalog-rules'
import { dateOf, parseSaleSearch } from '@shared/domain/sales-rules'
import type { ListCursor, MySalesInput, QuoteResult, Sale, SalePiece, SaleReturn, SalesEntry, SalesListInput, SalesPage } from '@shared/schemas/sales'

export interface SalesQueries {
  quote(productIds: string[], options: { withCost: boolean }): QuoteResult
  /** Las que hizo hoy esa persona (CA10). */
  mine(userId: string, input: MySalesInput): SalesPage
  list(input: SalesListInput): SalesPage
}

interface SaleRow {
  id: string
  seq: number
  occurred_at: number
  actor_name: string
  method: Sale['method']
  operation_number: string | null
  total_cents: number
  received_cents: number | null
}

/** De medianoche a medianoche, con la hora de la PC. */
function dayRange(date: string): { from: number; to: number } {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  return { from: new Date(year, month - 1, day).getTime(), to: new Date(year, month - 1, day + 1).getTime() }
}

interface ReturnRow {
  id: string
  seq: number
  kind: SaleReturn['kind']
  total_cents: number
  reason: string
  actor_name: string
  occurred_at: number
  sale_id: string
  folio: number
  sold_at: number
}
interface EntryRow {
  kind: ListCursor['kind']
  id: string
  seq: number
  at: number
}

/** Lecturas de ventas (008 CA8–CA10, CA12; 009 CA7, CA8). El SQL es fijo y todo valor entra por parámetro (TM9). */
export function createSalesQueries(db: DatabaseSync, clock: () => number = Date.now): SalesQueries {
  /** `full`: con motivo y quién lo hizo, que el empleado no ve (009 TM2). */
  function withReturnLines(rows: ReturnRow[], full: boolean): Map<string, SaleReturn> {
    const lines = db
      .prepare(
        `SELECT b.return_id, b.position, l.code, l.name, l.unit, b.quantity_milli AS quantityMilli, b.amount_cents AS amountCents, b.condition
         FROM json_each(?) AS wanted JOIN sale_return_lines AS b ON b.return_id = wanted.value
         JOIN sale_lines AS l ON l.sale_id = b.sale_id AND l.position = b.position ORDER BY b.position`
      )
      .all(JSON.stringify(rows.map((r) => r.id))) as unknown as (SaleReturn['lines'][number] & { return_id: string })[]
    const byReturn = new Map<string, SaleReturn>(
      rows.map((r) => [r.id, { seq: r.seq, kind: r.kind, occurredAt: r.occurred_at, totalCents: r.total_cents, reason: full ? r.reason : null, actorName: full ? r.actor_name : null, lines: [] }])
    )
    for (const { return_id, ...line } of lines) byReturn.get(return_id)!.lines.push(line)
    return byReturn
  }

  function withLines(rows: SaleRow[], full: boolean): Sale[] {
    const ids = JSON.stringify(rows.map((r) => r.id))
    const lines = db
      .prepare(
        `SELECT l.sale_id, l.position, l.code, l.name, l.unit, l.quantity_milli AS quantityMilli, l.list_price_cents AS listPriceCents, l.price_cents AS priceCents, l.amount_cents AS amountCents
         FROM json_each(?) AS wanted JOIN sale_lines AS l ON l.sale_id = wanted.value ORDER BY l.position`
      )
      .all(ids) as unknown as (Sale['lines'][number] & { sale_id: string })[]
    const bySale = new Map<string, Sale['lines']>(rows.map((r) => [r.id, []]))
    for (const { sale_id, ...line } of lines) bySale.get(sale_id)!.push(line)
    const returnRows = db
      .prepare(`SELECT r.id, r.seq, r.kind, r.total_cents, r.reason, r.actor_name, r.occurred_at, r.sale_id, s.seq AS folio, s.occurred_at AS sold_at FROM json_each(?) AS wanted JOIN sale_returns AS r ON r.sale_id = wanted.value JOIN sales AS s ON s.id = r.sale_id ORDER BY r.seq DESC`)
      .all(ids) as unknown as ReturnRow[]
    const returns = withReturnLines(returnRows, full)
    const returnsBySale = new Map<string, SaleReturn[]>(rows.map((r) => [r.id, []]))
    for (const r of returnRows) returnsBySale.get(r.sale_id)!.push(returns.get(r.id)!)
    return rows.map((r) => ({
      folio: r.seq,
      occurredAt: r.occurred_at,
      actorName: r.actor_name,
      method: r.method,
      operationNumber: r.operation_number,
      totalCents: r.total_cents,
      receivedCents: r.received_cents,
      lines: bySale.get(r.id)!,
      returns: returnsBySale.get(r.id)!
    }))
  }

  /** `userId`: solo las ventas de esa persona y nada de lo regresado; `null`: todo. */
  function ofDay(date: string, userId: string | null, before: ListCursor | undefined): SalesPage {
    const { from, to } = dayRange(date)
    const filter = { $from: from, $to: to, $user: userId }
    const totals = db
      .prepare(
        `SELECT COUNT(*) AS count, COALESCE(SUM(total_cents) FILTER (WHERE method = 'efectivo'), 0) AS cashCents, COALESCE(SUM(total_cents) FILTER (WHERE method = 'tarjeta'), 0) AS cardCents
         FROM sales WHERE occurred_at >= $from AND occurred_at < $to AND ($user IS NULL OR actor_user_id = $user)`
      )
      .get(filter) as { count: number; cashCents: number; cardCents: number }
    const returned = db
      .prepare(
        `SELECT COALESCE(SUM(total_cents), 0) AS cents, COUNT(*) FILTER (WHERE kind = 'cancelacion') AS cancellations, COUNT(*) FILTER (WHERE kind = 'devolucion') AS returns
         FROM sale_returns WHERE occurred_at >= $from AND occurred_at < $to`
      )
      .get({ $from: from, $to: to }) as { cents: number; cancellations: number; returns: number }
    // Por hora; con la misma, lo regresado va antes que su venta. El orden y el cursor usan los mismos tres datos.
    const rows = db
      .prepare(
        `SELECT kind, id, seq, at FROM (
           SELECT 'venta' AS kind, 0 AS rank, id, seq, occurred_at AS at FROM sales
             WHERE occurred_at >= $from AND occurred_at < $to AND ($user IS NULL OR actor_user_id = $user)
           UNION ALL
           SELECT 'devolucion', 1, id, seq, occurred_at FROM sale_returns
             WHERE $user IS NULL AND occurred_at >= $from AND occurred_at < $to
         ) WHERE $at IS NULL OR (at, rank, seq) < ($at, $rank, $seq)
         ORDER BY at DESC, rank DESC, seq DESC LIMIT $limit`
      )
      .all({ ...filter, $at: before?.at ?? null, $rank: before?.kind === 'devolucion' ? 1 : 0, $seq: before?.seq ?? null, $limit: PAGE_SIZE + 1 }) as unknown as EntryRow[]
    const page = rows.slice(0, PAGE_SIZE)
    const idsOf = (kind: EntryRow['kind']) => JSON.stringify(page.filter((r) => r.kind === kind).map((r) => r.id))
    const saleRows = db.prepare(`SELECT s.id, s.seq, s.occurred_at, s.actor_name, s.method, s.operation_number, s.total_cents, s.received_cents FROM json_each(?) AS wanted JOIN sales AS s ON s.id = wanted.value`).all(idsOf('venta')) as unknown as SaleRow[]
    const sales = new Map(withLines(saleRows, userId === null).map((sale) => [sale.folio, sale]))
    const returnRows = db.prepare(`SELECT r.id, r.seq, r.kind, r.total_cents, r.reason, r.actor_name, r.occurred_at, r.sale_id, s.seq AS folio, s.occurred_at AS sold_at FROM json_each(?) AS wanted JOIN sale_returns AS r ON r.id = wanted.value JOIN sales AS s ON s.id = r.sale_id`).all(idsOf('devolucion')) as unknown as ReturnRow[]
    const returns = withReturnLines(returnRows, true)
    const byId = new Map(returnRows.map((r) => [r.id, r]))
    const last = page.at(-1)
    return {
      entries: page.map((row): SalesEntry => {
        if (row.kind === 'venta') return { kind: 'venta', sale: sales.get(row.seq)! }
        const { folio, sold_at } = byId.get(row.id)!
        return { kind: 'devolucion', folio, soldAt: sold_at, back: returns.get(row.id)! }
      }),
      next: rows.length > PAGE_SIZE && last ? { at: last.at, kind: last.kind, seq: last.seq } : null,
      day: { date, ...totals, returned: userId === null ? returned : null }
    }
  }

  return {
    quote(productIds, { withCost }) {
      const rows = db
        .prepare(
          `SELECT p.id AS productId, p.code, p.name, p.unit, p.price_cents AS priceCents, p.cost_cents AS costCents, p.stock_milli AS stockMilli, p.active
           FROM json_each(?) AS wanted JOIN products AS p ON p.id = wanted.value ORDER BY wanted.key`
        )
        .all(JSON.stringify(productIds)) as unknown as (Omit<SalePiece, 'active'> & { active: number })[]
      return { pieces: rows.map((r) => ({ ...r, costCents: withCost ? r.costCents : null, active: r.active === 1 })) }
    },
    mine: (userId, { before }) => ofDay(dateOf(clock()), userId, before),
    list(input) {
      if (!('search' in input)) return ofDay(input.day ?? dateOf(clock()), null, input.before)
      const wanted = parseSaleSearch(input.search)
      if (!wanted) return { entries: [], next: null, day: null }
      const rows = db
        .prepare(`SELECT s.id, s.seq, s.occurred_at, s.actor_name, s.method, s.operation_number, s.total_cents, s.received_cents FROM sales AS s WHERE s.seq = ? OR s.operation_number = ? ORDER BY s.seq DESC`)
        .all(wanted.folio, wanted.operation ?? null) as unknown as SaleRow[]
      return { entries: withLines(rows, true).map((sale) => ({ kind: 'venta', sale })), next: null, day: null }
    }
  }
}
