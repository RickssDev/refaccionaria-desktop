/** Cantidades en milésimas enteras (CA6). Único módulo que las lee y escribe, sin decimales flotantes. */
export const UNITS = ['pieza', 'litro', 'metro'] as const
export type Unit = (typeof UNITS)[number]
/** Tope de una cantidad y de una existencia: 99,999. */
export const MAX_MILLI = 99_999_000

export type QuantityProblem = 'empty' | 'format' | 'decimal-comma' | 'negative' | 'decimals' | 'whole' | 'too-large'
export type ParsedQuantity = { ok: true; milli: number } | { ok: false; problem: QuantityProblem }

const fail = (problem: QuantityProblem): ParsedQuantity => ({ ok: false, problem })

/**
 * Lee una cantidad escrita a mano: punto para los decimales (hasta tres) y comas solo como separador
 * de miles bien colocado. «2,5» y «0,500» se rechazan: no se adivina. Por pieza, solo enteros.
 */
export function parseQuantity(text: string, unit: Unit): ParsedQuantity {
  const typed = text.trim()
  if (typed === '') return fail('empty')
  if (/^-/.test(typed)) return fail('negative')
  // Ningún número con miles empieza por cero: «0,500» es medio, no quinientos.
  if (/^(?:[0-9]+,[0-9]{1,2}|0+,[0-9]+)$/.test(typed)) return fail('decimal-comma')
  const match = /^([1-9][0-9]{0,2}(?:,[0-9]{3})+|[0-9]*)(?:\.([0-9]+))?$/.exec(typed)
  if (!match || (match[1] === '' && match[2] === undefined)) return fail('format')
  const decimals = match[2] ?? ''
  if (decimals.length > 3) return fail('decimals')
  const whole = match[1]!.replaceAll(',', '').replace(/^0+/, '')
  if (whole.length > 5) return fail('too-large')
  const milli = Number(whole || '0') * 1000 + Number(decimals.padEnd(3, '0'))
  if (milli > MAX_MILLI) return fail('too-large')
  return unit === 'pieza' && milli % 1000 !== 0 ? fail('whole') : { ok: true, milli }
}

const PROBLEM: Record<Exclude<QuantityProblem, 'format'>, string> = {
  empty: 'Escribe la cantidad.',
  'decimal-comma': 'Usa punto para los decimales: 2.5.',
  negative: 'No puede ser menor que cero.',
  decimals: 'Usa como máximo tres decimales.',
  whole: 'Se cuenta por pieza: escribe un número entero.',
  'too-large': 'El máximo es 99,999.'
}
export const problemText = (problem: QuantityProblem, unit: Unit): string =>
  problem === 'format' ? (unit === 'pieza' ? 'Escribe un número, como 12.' : 'Escribe un número, como 12 o 2.5.') : PROBLEM[problem]
export function quantityProblem(text: string, unit: Unit): string | undefined {
  const parsed = parseQuantity(text, unit)
  return parsed.ok ? undefined : problemText(parsed.problem, unit)
}

/** Cifra con separador de miles y sin ceros sobrantes: «1,234.5». */
export function quantityToInput(milli: number): string {
  if (!Number.isSafeInteger(milli) || milli < 0) throw new Error('Se esperaban milésimas enteras')
  const digits = String(milli).padStart(4, '0')
  const decimals = digits.slice(-3).replace(/0+$/, '')
  return digits.slice(0, -3).replace(/\B(?=(\d{3})+$)/g, ',') + (decimals ? `.${decimals}` : '')
}

const PLURAL: Record<Unit, string> = { pieza: 'piezas', litro: 'litros', metro: 'metros' }
export const unitName = (milli: number, unit: Unit): string => (Math.abs(milli) === 1000 ? unit : PLURAL[unit])
/** «12 piezas», «1 litro», «0.25 metros». */
export const formatQuantity = (milli: number, unit: Unit): string => `${quantityToInput(milli)} ${unitName(milli, unit)}`
/** Cambio con signo: «+6», «−1», «0». */
export const formatChange = (milli: number): string => (milli > 0 ? '+' : milli < 0 ? '−' : '') + quantityToInput(Math.abs(milli))
/** Un precio por pieza no necesita decirlo (CA1). */
export const pricePer = (unit: Unit): string | null => (unit === 'pieza' ? null : `por ${unit}`)
