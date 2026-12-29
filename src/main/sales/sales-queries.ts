import type { DatabaseSync } from 'node:sqlite'
import { PAGE_SIZE } from '@shared/domain/catalog-rules'
import { dateOf, parseSaleSearch } from '@shared/domain/sales-rules'
import type { MySalesInput, QuoteResult, Sale, SalePiece, SalesListInput, SalesPage } from '@shared/schemas/sales'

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

/** Lecturas de ventas (CA8–CA10, CA12). El SQL es fijo y todo valor entra por parámetro (TM9). */
export function createSalesQueries(db: DatabaseSync, clock: () => number = Date.now): SalesQueries {
  function withLines(rows: SaleRow[]): Sale[] {
    const lines = db
      .prepare(
        `SELECT l.sale_id, l.code, l.name, l.unit, l.quantity_milli AS quantityMilli, l.list_price_cents AS listPriceCents, l.price_cents AS priceCents, l.amount_cents AS amountCents
         FROM json_each(?) AS wanted JOIN sale_lines AS l ON l.sale_id = wanted.value ORDER BY l.position`
      )
      .all(JSON.stringify(rows.map((r) => r.id))) as unknown as (Sale['lines'][number] & { sale_id: string })[]
    const bySale = new Map<string, Sale['lines']>(rows.map((r) => [r.id, []]))
    for (const { sale_id, ...line } of lines) bySale.get(sale_id)!.push(line)
    return rows.map((r) => ({
      folio: r.seq,
      occurredAt: r.occurred_at,
      actorName: r.actor_name,
      method: r.method,
      operationNumber: r.operation_number,
      totalCents: r.total_cents,
      receivedCents: r.received_cents,
      lines: bySale.get(r.id)!
    }))
  }

  function ofDay(date: string, userId: string | null, before: number | undefined): SalesPage {
    const { from, to } = dayRange(date)
    const filter = { $from: from, $to: to, $user: userId }
    const totals = db
      .prepare(
        `SELECT COUNT(*) AS count, COALESCE(SUM(total_cents) FILTER (WHERE method = 'efectivo'), 0) AS cashCents, COALESCE(SUM(total_cents) FILTER (WHERE method = 'tarjeta'), 0) AS cardCents
         FROM sales WHERE occurred_at >= $from AND occurred_at < $to AND ($user IS NULL OR actor_user_id = $user)`
      )
      .get(filter) as { count: number; cashCents: number; cardCents: number }
    const rows = db
      .prepare(
        `SELECT id, seq, occurred_at, actor_name, method, operation_number, total_cents, received_cents FROM sales
         WHERE occurred_at >= $from AND occurred_at < $to AND ($user IS NULL OR actor_user_id = $user) AND ($before IS NULL OR seq < $before)
         ORDER BY seq DESC LIMIT $limit`
      )
      .all({ ...filter, $before: before ?? null, $limit: PAGE_SIZE + 1 }) as unknown as SaleRow[]
    const page = rows.slice(0, PAGE_SIZE)
    return { sales: withLines(page), next: rows.length > PAGE_SIZE ? page.at(-1)!.seq : null, day: { date, ...totals } }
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
      if (!wanted) return { sales: [], next: null, day: null }
      const rows = db
        .prepare(
          `SELECT id, seq, occurred_at, actor_name, method, operation_number, total_cents, received_cents FROM sales
           WHERE seq = ? OR operation_number = ? ORDER BY seq DESC`
        )
        .all(wanted.folio, wanted.operation ?? null) as unknown as SaleRow[]
      return { sales: withLines(rows), next: null, day: null }
    }
  }
}
