import type { DatabaseSync } from 'node:sqlite'
import { PAGE_SIZE } from '@shared/domain/catalog-rules'
import { periodRange, rangeProblems, type MissingPiece, type Totals } from '@shared/domain/ledger-rules'
import { dateOf } from '@shared/domain/sales-rules'
import { MISSING_MAX, type Ledger, type LedgerCursor, type LedgerEntry, type LedgerGetInput, type LedgerGetResult, type LedgerListInput, type LedgerPage } from '@shared/schemas/ledger'
import { dayRange } from '../db/day-range'

export interface LedgerQueries {
  get(input: LedgerGetInput): LedgerGetResult
  list(input: LedgerListInput): LedgerPage
}

interface EntryRow {
  seq: number
  entryId: string
  version: number
  action: 'alta' | 'correccion' | 'baja'
  kind: LedgerEntry['kind']
  category: string
  date: string
  concept: string
  amountCents: number
  method: LedgerEntry['method']
  reason: string | null
  actorName: string
}

/**
 * Lecturas de «Cuentas» (010 CA2, CA4–CA7). Nada se guarda sumado: sale de ventas, devoluciones,
 * movimientos y apuntes. El SQL es fijo y todo valor entra por parámetro (TM6).
 */
export function createLedgerQueries(db: DatabaseSync, clock: () => number = Date.now): LedgerQueries {
  /** Por fecha y, en el mismo día, lo último que se guardó. Los quitados también van. */
  function list(from: string, to: string, before: LedgerCursor | null): LedgerPage {
    const rows = db
      .prepare(
        `SELECT seq, entry_id AS entryId, version, action, kind, category, happened_on AS date, concept, amount_cents AS amountCents, method, reason, actor_name AS actorName
         FROM ledger_entries AS e
         WHERE happened_on BETWEEN $from AND $to AND ($date IS NULL OR (happened_on, seq) < ($date, $seq))
           AND NOT EXISTS (SELECT 1 FROM ledger_entries AS n WHERE n.entry_id = e.entry_id AND n.version > e.version)
         ORDER BY happened_on DESC, seq DESC LIMIT $limit`
      )
      .all({ $from: from, $to: to, $date: before?.date ?? null, $seq: before?.seq ?? null, $limit: PAGE_SIZE + 1 }) as unknown as EntryRow[]
    const page = rows.slice(0, PAGE_SIZE)
    const last = page.at(-1)
    return {
      entries: page.map(({ entryId, version, action, kind, category, date, concept, amountCents, method, reason, actorName }) => ({
        entryId,
        version,
        kind,
        category,
        date,
        concept,
        amountCents,
        method,
        removed: action === 'baja' ? { reason: reason ?? '', actorName } : null
      })),
      next: rows.length > PAGE_SIZE && last ? { date: last.date, seq: last.seq } : null
    }
  }

  /** Los apuntes vigentes del periodo, sumados por tipo. */
  const byCategory = (from: string, to: string) =>
    db
      .prepare(
        `SELECT kind, category, SUM(amount_cents) AS cents FROM ledger_entries AS e
         WHERE happened_on BETWEEN $from AND $to AND action <> 'baja'
           AND NOT EXISTS (SELECT 1 FROM ledger_entries AS n WHERE n.entry_id = e.entry_id AND n.version > e.version)
         GROUP BY kind, category ORDER BY cents DESC, category`
      )
      .all({ $from: from, $to: to }) as unknown as { kind: LedgerEntry['kind']; category: string; cents: number }[]

  /** Dinero y costo de lo que se movió entre dos momentos. El costo redondea como `lineAmount`: medio centavo sube. */
  function moved(range: { $from: number; $to: number }) {
    const { soldCents } = db.prepare('SELECT COALESCE(SUM(total_cents), 0) AS soldCents FROM sales WHERE occurred_at >= $from AND occurred_at < $to').get(range) as { soldCents: number }
    const { returnedCents } = db.prepare('SELECT COALESCE(SUM(total_cents), 0) AS returnedCents FROM sale_returns WHERE occurred_at >= $from AND occurred_at < $to').get(range) as {
      returnedCents: number
    }
    const { sold } = db
      .prepare(
        `SELECT COALESCE(SUM((l.quantity_milli * l.cost_cents + 500) / 1000), 0) AS sold
         FROM sales AS s JOIN sale_lines AS l ON l.sale_id = s.id WHERE s.occurred_at >= $from AND s.occurred_at < $to`
      )
      .get(range) as { sold: number }
    // Por acumulado, como el dinero (009): las partes de un renglón suman su costo exacto.
    const back = db
      .prepare(
        `WITH back AS (
           SELECT b.condition, l.cost_cents AS cost, b.quantity_milli AS quantity,
             (SELECT COALESCE(SUM(p.quantity_milli), 0) FROM sale_return_lines AS p JOIN sale_returns AS pr ON pr.id = p.return_id
              WHERE p.sale_id = b.sale_id AND p.position = b.position AND pr.seq < r.seq) AS before
           FROM sale_returns AS r JOIN sale_return_lines AS b ON b.return_id = r.id JOIN sale_lines AS l ON l.sale_id = b.sale_id AND l.position = b.position
           WHERE r.occurred_at >= $from AND r.occurred_at < $to AND l.cost_cents IS NOT NULL),
         parts AS (SELECT condition, ((before + quantity) * cost + 500) / 1000 - (before * cost + 500) / 1000 AS cents FROM back)
         SELECT COALESCE(SUM(cents), 0) AS everything, COALESCE(SUM(cents) FILTER (WHERE condition = 'danada'), 0) AS damaged FROM parts`
      )
      .get(range) as { everything: number; damaged: number }
    const lost = db
      .prepare(
        `SELECT COALESCE(SUM((-change_milli * cost_cents + 500) / 1000) FILTER (WHERE kind = 'merma'), 0) AS wasteCents,
           COALESCE(SUM((-change_milli * cost_cents + 500) / 1000) FILTER (WHERE kind = 'uso'), 0) AS useCents
         FROM stock_movements WHERE kind IN ('merma', 'uso') AND occurred_at >= $from AND occurred_at < $to`
      )
      .get(range) as { wasteCents: number; useCents: number }
    return { soldCents, returnedCents, costCents: sold - back.everything, damagedCents: back.damaged, ...lost }
  }

  /** Lo que salió sin costo y no volvió bueno en el mismo periodo (CA7). */
  function missingCost(range: { $from: number; $to: number }): Ledger['missing'] {
    const rows = db
      .prepare(
        `WITH gone AS (
           SELECT l.product_id AS id, l.quantity_milli AS quantity FROM sales AS s JOIN sale_lines AS l ON l.sale_id = s.id
           WHERE s.occurred_at >= $from AND s.occurred_at < $to AND l.cost_cents IS NULL
           UNION ALL
           SELECT l.product_id, -b.quantity_milli FROM sale_returns AS r JOIN sale_return_lines AS b ON b.return_id = r.id JOIN sale_lines AS l ON l.sale_id = b.sale_id AND l.position = b.position
           WHERE r.occurred_at >= $from AND r.occurred_at < $to AND b.condition = 'buena' AND l.cost_cents IS NULL
           UNION ALL
           SELECT product_id, -change_milli FROM stock_movements WHERE kind IN ('merma', 'uso') AND occurred_at >= $from AND occurred_at < $to AND cost_cents IS NULL),
         net AS (SELECT id, SUM(quantity) AS quantityMilli FROM gone GROUP BY id HAVING SUM(quantity) > 0)
         SELECT p.code, p.name, p.unit, net.quantityMilli, COUNT(*) OVER () AS count FROM net JOIN products AS p ON p.id = net.id ORDER BY p.code_key LIMIT $limit`
      )
      .all({ ...range, $limit: MISSING_MAX }) as unknown as (MissingPiece & { count: number })[]
    return { count: rows[0]?.count ?? 0, pieces: rows.map(({ code, name, unit, quantityMilli }) => ({ code, name, unit, quantityMilli })) }
  }

  return {
    get(input) {
      if (!('period' in input)) {
        const fields = rangeProblems(input.from, input.to)
        if (fields.from || fields.to) return { status: 'invalid', fields }
      }
      const { from, to } = 'period' in input ? periodRange(input.period, dateOf(clock())) : input
      const range = { $from: dayRange(from).from, $to: dayRange(to).to }
      const sums = byCategory(from, to)
      const sumOf = (kind: LedgerEntry['kind']) => sums.filter((s) => s.kind === kind).reduce((total, s) => total + s.cents, 0)
      const totals: Totals = { ...moved(range), otherCents: sumOf('ingreso'), expensesCents: sumOf('gasto') }
      return {
        status: 'ok',
        from,
        to,
        totals,
        categories: sums.filter((s) => s.kind === 'gasto').map(({ category, cents }) => ({ category, cents })),
        missing: missingCost(range),
        ...list(from, to, null)
      }
    },
    list: ({ from, to, before }) => list(from, to, before)
  }
}
