import { lookupKey, lookupWords } from './lookup-key'

/** Compatibilidades con motos y cuatrimotos: rangos de años y sus textos (CA1, CA3, CA8). */
export const YEAR_MIN = 1950
export const OPTIONS_MAX = 8

/** `null, null` = todos los años; `yearTo: null` = desde ese año en adelante. */
export interface YearRange {
  yearFrom: number | null
  yearTo: number | null
}
export interface FitmentLabel extends YearRange {
  modelId: string
  make: string
  model: string
}
export type RangeProblem = 'to-without-from' | 'out-of-range' | 'inverted'
export interface VehicleModelName {
  id: string
  make: string
  name: string
}
export interface VehicleOption {
  modelId: string
  year: number | null
  label: string
}

/** Último año admitido: el siguiente al del reloj. */
export function maxYear(now: Date): number {
  return now.getFullYear() + 1
}

const validYear = (year: number, max: number) => Number.isInteger(year) && year >= YEAR_MIN && year <= max

export function rangeProblem({ yearFrom, yearTo }: YearRange, max: number): RangeProblem | undefined {
  if (yearFrom === null) return yearTo === null ? undefined : 'to-without-from'
  if (!validYear(yearFrom, max) || (yearTo !== null && !validYear(yearTo, max))) return 'out-of-range'
  return yearTo !== null && yearTo < yearFrom ? 'inverted' : undefined
}

const start = (range: YearRange) => range.yearFrom ?? -Infinity
const end = (range: YearRange) => range.yearTo ?? Infinity

export function overlaps(a: YearRange, b: YearRange): boolean {
  return start(a) <= end(b) && start(b) <= end(a)
}

export function coversYear(range: YearRange, year: number): boolean {
  return start(range) <= year && year <= end(range)
}

export function rangeText({ yearFrom, yearTo }: YearRange): string {
  if (yearFrom === null) return 'todos los años'
  if (yearTo === null) return `${yearFrom} en adelante`
  return yearFrom === yearTo ? String(yearFrom) : `${yearFrom}–${yearTo}`
}

const byText = (a: string, b: string) => a.localeCompare(b, 'es', { numeric: true })
const yearsOf = (ranges: readonly YearRange[]) =>
  [...ranges]
    .sort((a, b) => start(a) - start(b))
    .map(rangeText)
    .join(', ')

/** Un texto por modelo, en orden alfabético, con sus rangos juntos: «Italika FT150 2008–2012, 2015–2020». */
export function fitmentTexts(fitments: readonly FitmentLabel[]): string[] {
  const byModel = new Map<string, FitmentLabel[]>()
  for (const fitment of fitments) byModel.set(fitment.modelId, [...(byModel.get(fitment.modelId) ?? []), fitment])
  return [...byModel.values()].map((group) => `${group[0]!.make} ${group[0]!.model} ${yearsOf(group)}`).sort(byText)
}

/** Lo que se lee en el renglón: con moto elegida, solo sus años; sin ella, el primer modelo «y N más». */
export function compatibilitySummary(product: { universal: boolean; fitments: readonly FitmentLabel[] }, modelId?: string | null): string {
  if (product.universal) return 'Universal'
  if (product.fitments.length === 0) return 'Sin registrar'
  if (modelId) return yearsOf(product.fitments.filter((f) => f.modelId === modelId))
  const [first, ...others] = fitmentTexts(product.fitments)
  return others.length > 0 ? `${first} y ${others.length} más` : first!
}

export const vehicleLabel = ({ make, name }: Pick<VehicleModelName, 'make' | 'name'>, year: number | null): string => `${make} ${name}${year === null ? '' : ` ${year}`}`

/**
 * Lee «ft150 2020» como modelo y año. La última palabra es el año si es válido y ningún modelo
 * contiene todas las palabras; sin año, la moto sirve para cualquier año.
 */
export function vehicleOptions(text: string, models: readonly VehicleModelName[], max: number): VehicleOption[] {
  const words = lookupWords(text)
  const matching = (wanted: string[]) =>
    wanted.length === 0
      ? []
      : models.filter((m) => {
          const key = lookupKey(`${m.make} ${m.name}`)
          return wanted.every((word) => key.includes(word))
        })
  let found = matching(words)
  let year: number | null = null
  const last = words.at(-1)
  if (found.length === 0 && last && /^\d{4}$/.test(last) && validYear(Number(last), max)) {
    year = Number(last)
    found = matching(words.slice(0, -1))
  }
  return found
    .map((m) => ({ modelId: m.id, year, label: vehicleLabel(m, year) }))
    .sort((a, b) => byText(a.label, b.label))
    .slice(0, OPTIONS_MAX)
}
