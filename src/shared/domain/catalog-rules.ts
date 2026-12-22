import { lookupKey } from './lookup-key'
import { overlaps, rangeProblem, type YearRange } from './fitment'
import { parseCents, type MoneyProblem } from './money'
import { parseQuantity, problemText, type Unit } from './quantity'

/**
 * Reglas de captura del catálogo (CA5, CA7, CA8, CA9, CA10). Las usan el servicio del main, que
 * manda, y las pantallas, para avisar junto al campo sin recortar lo escrito.
 */
export const LIMITS = {
  code: 20,
  name: 80,
  partNumber: 40,
  brand: 40,
  size: 30,
  location: 20,
  notes: 300,
  make: 40,
  model: 40,
  category: 40,
  search: 100,
  fitments: 200
} as const
export const PAGE_SIZE = 50

/** Lo que se captura: los importes viajan como texto y el main los convierte a centavos. */
export interface ProductDraft {
  code: string
  name: string
  categoryId: string
  partNumber: string
  brand: string
  size: string
  location: string
  notes: string
  price: string
  cost: string
  /** Cómo se cuenta (004 CA2). */
  unit: Unit
  /** Existencia mínima, como texto; vacía si no lleva. */
  minimum: string
  universal: boolean
  fitments: (YearRange & { modelId: string })[]
}
export type ProductField = Exclude<keyof ProductDraft, 'universal'>
export type ProductProblems = Partial<Record<ProductField, string>>

export interface ProductValues {
  code: string
  name: string
  categoryId: string
  partNumber: string | null
  brand: string | null
  size: string | null
  location: string | null
  notes: string | null
  priceCents: number
  costCents: number | null
  unit: Unit
  minMilli: number | null
  universal: boolean
  fitments: (YearRange & { modelId: string })[]
}

export const tooLong = (text: string, max: number) => ([...text.trim()].length > max ? `Usa como máximo ${max} caracteres.` : undefined)

/** Texto obligatorio: algo escrito, dentro de su límite y con al menos una letra o un número. */
export function requiredTextProblem(text: string, max: number, empty: string): string | undefined {
  if (text.trim() === '') return empty
  return tooLong(text, max) ?? (lookupKey(text) === '' ? 'Escribe al menos una letra o un número.' : undefined)
}

export const searchProblem = (text: string): string | undefined => (text.length > LIMITS.search ? `Escribe ${LIMITS.search} caracteres o menos.` : undefined)

const MONEY: Record<Exclude<MoneyProblem, 'empty'>, string> = {
  format: 'Escribe un importe como 1,234.50.',
  'decimal-comma': 'Usa punto para los centavos: 12.50.',
  negative: 'No puede ser menor que cero.',
  decimals: 'Usa como máximo dos decimales.',
  'too-large': 'El máximo es $999,999.99.'
}
/** Problema de un importe opcional: vacío vale. */
export function moneyProblem(text: string): string | undefined {
  const parsed = parseCents(text)
  return parsed.ok || parsed.problem === 'empty' ? undefined : MONEY[parsed.problem]
}

const RANGE = {
  'to-without-from': 'Escribe también desde qué año.',
  inverted: 'El año final no puede ser menor que el inicial.'
} as const

/** Problema de un rango de años, solo o frente a los otros rangos del mismo modelo. */
export function yearsProblem(range: YearRange, others: readonly YearRange[], max: number): string | undefined {
  const problem = rangeProblem(range, max)
  if (problem === 'out-of-range') return `Escribe un año entre 1950 y ${max}.`
  if (problem) return RANGE[problem]
  return others.some((other) => overlaps(range, other)) ? 'Esos años se enciman con otros del mismo modelo.' : undefined
}

function fitmentsProblem(draft: ProductDraft, max: number): string | undefined {
  if (draft.universal) return draft.fitments.length > 0 ? 'Un producto universal no lleva modelos: quítalos.' : undefined
  if (draft.fitments.length > LIMITS.fitments) return `Agrega como máximo ${LIMITS.fitments} compatibilidades.`
  for (const [i, fitment] of draft.fitments.entries()) {
    const others = draft.fitments.slice(0, i).filter((f) => f.modelId === fitment.modelId)
    const problem = yearsProblem(fitment, others, max)
    if (problem) return problem
  }
  return undefined
}

/** Mínimo opcional, con las reglas de la unidad elegida. */
export function minimumProblem(text: string, unit: Unit): string | undefined {
  const parsed = parseQuantity(text, unit)
  if (!parsed.ok) return parsed.problem === 'empty' ? undefined : problemText(parsed.problem, unit)
  return parsed.milli === 0 ? 'Debe ser mayor que cero. Déjalo vacío si no lleva mínimo.' : undefined
}

export type ProductCheck = { ok: true; values: ProductValues } | { ok: false; fields: ProductProblems }

/** Valida un producto completo. No comprueba lo que solo sabe la base (repetidos, categoría, modelos). */
export function checkProduct(draft: ProductDraft, max: number): ProductCheck {
  const price = parseCents(draft.price)
  const cost = parseCents(draft.cost)
  const minimum = parseQuantity(draft.minimum, draft.unit)
  const found: Record<ProductField, string | undefined> = {
    name: requiredTextProblem(draft.name, LIMITS.name, 'Escribe el nombre.'),
    categoryId: draft.categoryId === '' ? 'Elige una categoría.' : undefined,
    code: requiredTextProblem(draft.code, LIMITS.code, 'Escribe el código.'),
    price: price.ok ? (price.cents === 0 ? 'Debe ser mayor que $0.00.' : undefined) : price.problem === 'empty' ? 'Escribe el precio.' : MONEY[price.problem],
    cost: moneyProblem(draft.cost),
    unit: undefined, // solo la base sabe si ya hay movimientos
    minimum: minimumProblem(draft.minimum, draft.unit),
    partNumber: tooLong(draft.partNumber, LIMITS.partNumber),
    brand: tooLong(draft.brand, LIMITS.brand),
    size: tooLong(draft.size, LIMITS.size),
    location: tooLong(draft.location, LIMITS.location),
    notes: tooLong(draft.notes, LIMITS.notes),
    fitments: fitmentsProblem(draft, max)
  }
  const fields = Object.fromEntries(Object.entries(found).filter(([, problem]) => problem !== undefined)) as ProductProblems
  if (Object.keys(fields).length > 0 || !price.ok) return { ok: false, fields }
  const optional = (text: string) => text.trim() || null
  return {
    ok: true,
    values: {
      code: draft.code.trim(),
      name: draft.name.trim(),
      categoryId: draft.categoryId,
      partNumber: optional(draft.partNumber),
      brand: optional(draft.brand),
      size: optional(draft.size),
      location: optional(draft.location),
      notes: optional(draft.notes),
      priceCents: price.cents,
      costCents: cost.ok ? cost.cents : null,
      unit: draft.unit,
      minMilli: minimum.ok ? minimum.milli : null,
      universal: draft.universal,
      fitments: draft.fitments.map(({ modelId, yearFrom, yearTo }) => ({ modelId, yearFrom, yearTo }))
    }
  }
}

export type ModelProblems = Partial<Record<'make' | 'name', string>>
export function modelProblems(input: { make: string; name: string }): ModelProblems {
  const make = requiredTextProblem(input.make, LIMITS.make, 'Escribe la marca.')
  const name = requiredTextProblem(input.name, LIMITS.model, 'Escribe el modelo.')
  return { ...(make ? { make } : {}), ...(name ? { name } : {}) }
}
export const categoryProblem = (name: string) => requiredTextProblem(name, LIMITS.category, 'Escribe el nombre de la categoría.')

export interface MakeChange {
  /** Marca que se guarda. */
  make: string
  /** `true`: cambia en todos los modelos de la marca actual. */
  everyModel: boolean
  /** Modelos que cambian de marca al guardar. */
  models: number
}

/**
 * Qué pasa con la marca al guardar un modelo (CA9). Al agregar, manda la escritura registrada. Al
 * editar, escribirla distinto o con un nombre nuevo la corrige en todos sus modelos; si el nombre
 * ya es otra marca registrada, solo ese modelo pasa a ella.
 */
export function makeChange(models: readonly { id: string; make: string }[], modelId: string | undefined, typed: string): MakeChange {
  const make = typed.trim()
  const key = lookupKey(make)
  const current = models.find((m) => m.id === modelId)
  const registered = models.find((m) => lookupKey(m.make) === key)?.make
  if (!current) return { make: registered ?? make, everyModel: false, models: 0 }
  if (current.make === make) return { make, everyModel: false, models: 0 }
  const currentKey = lookupKey(current.make)
  if (registered !== undefined && key !== currentKey) return { make: registered, everyModel: false, models: 1 }
  return { make, everyModel: true, models: models.filter((m) => lookupKey(m.make) === currentKey).length }
}
