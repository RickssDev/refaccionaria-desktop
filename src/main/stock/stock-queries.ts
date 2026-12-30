import type { DatabaseSync } from 'node:sqlite'
import { PAGE_SIZE } from '@shared/domain/catalog-rules'
import type { StockHistory, StockHistoryInput, StockMovement } from '@shared/schemas/stock'

export interface StockQueries {
  history(input: StockHistoryInput): StockHistory
}

interface MovementRow {
  seq: number
  kind: StockMovement['kind']
  sale_folio: number | null
  change_milli: number
  before_milli: number
  after_milli: number
  cost_cents: number | null
  note: string | null
  actor_name: string
  occurred_at: number
  is_first: number
}

/** Historial de un producto (CA8). Manda `seq`, no la fecha: el reloj de la PC puede atrasarse. */
export function createStockQueries(db: DatabaseSync): StockQueries {
  return {
    history({ productId, before }) {
      const rows = db
        .prepare(
          `SELECT seq, kind, change_milli, before_milli, after_milli, cost_cents, note, actor_name, occurred_at,
             (SELECT s.seq FROM sales AS s WHERE s.id = COALESCE(sale_id, (SELECT r.sale_id FROM sale_returns AS r WHERE r.id = return_id))) AS sale_folio,
             seq = (SELECT MIN(seq) FROM stock_movements WHERE product_id = $product) AS is_first
           FROM stock_movements WHERE product_id = $product AND ($before IS NULL OR seq < $before)
           ORDER BY seq DESC LIMIT $limit`
        )
        .all({ $product: productId, $before: before ?? null, $limit: PAGE_SIZE + 1 }) as unknown as MovementRow[]
      const page = rows.slice(0, PAGE_SIZE)
      return {
        movements: page.map((r) => ({
          seq: r.seq,
          kind: r.kind,
          saleFolio: r.sale_folio,
          changeMilli: r.change_milli,
          beforeMilli: r.is_first === 1 ? null : r.before_milli,
          afterMilli: r.after_milli,
          // El de merma y uso es para las cuentas; aquí se enseña el que se escribió en una entrada.
          costCents: r.kind === 'entrada' ? r.cost_cents : null,
          note: r.note,
          actorName: r.actor_name,
          occurredAt: r.occurred_at
        })),
        next: rows.length > PAGE_SIZE ? page.at(-1)!.seq : null
      }
    }
  }
}
