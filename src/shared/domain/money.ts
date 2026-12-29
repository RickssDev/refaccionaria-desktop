/** Dinero en centavos enteros (P13). Único módulo que lee y escribe importes, sin decimales flotantes. */
export const MAX_CENTS = 99_999_999

export type MoneyProblem = 'empty' | 'format' | 'decimal-comma' | 'negative' | 'decimals' | 'too-large'
export type ParsedMoney = { ok: true; cents: number } | { ok: false; problem: MoneyProblem }

const fail = (problem: MoneyProblem): ParsedMoney => ({ ok: false, problem })

/**
 * Lee un importe escrito a mano: `$` y espacios a los lados opcionales, punto para los centavos y
 * comas solo como separador de miles bien colocado. «12,50» y «0,500» se rechazan: no se adivina.
 */
export function parseCents(text: string): ParsedMoney {
  const trimmed = text.trim()
  if (/^-/.test(trimmed)) return fail('negative')
  const amount = trimmed.replace(/^\$\s*/, '')
  if (amount === '') return fail('empty')
  // Ningún número con miles empieza por cero: «0,500» es medio, no quinientos.
  if (/^(?:[0-9]+,[0-9]{1,2}|0+,[0-9]+)$/.test(amount)) return fail('decimal-comma')
  const match = /^([1-9][0-9]{0,2}(?:,[0-9]{3})+|[0-9]*)(?:\.([0-9]+))?$/.exec(amount)
  if (!match || (match[1] === '' && match[2] === undefined)) return fail('format')
  const decimals = match[2] ?? ''
  if (decimals.length > 2) return fail('decimals')
  const pesos = match[1]!.replaceAll(',', '').replace(/^0+/, '')
  if (pesos.length > 6) return fail('too-large')
  return { ok: true, cents: Number(pesos || '0') * 100 + Number(decimals.padEnd(2, '0')) }
}

/** Importe con separador de miles y dos decimales, sin `$`: «1,234.50». */
export function centsToInput(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new Error('Se esperaban centavos enteros')
  const digits = String(cents).padStart(3, '0')
  return `${digits.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, ',')}.${digits.slice(-2)}`
}

/** Importe para mostrar, en pesos: «$1,234.50». */
export function formatCents(cents: number): string {
  return `$${centsToInput(cents)}`
}

/** Importe que puede ser negativo: «−$484.00». */
export function formatSigned(cents: number): string {
  return cents < 0 ? `−${formatCents(-cents)}` : formatCents(cents)
}

/**
 * Importe de una cantidad en milésimas por su precio en centavos, al centavo más cercano (medio
 * centavo sube). Con `BigInt`: el producto puede pasar de lo que un número guarda exacto.
 */
export function lineAmount(quantityMilli: number, priceCents: number): number {
  if (!Number.isSafeInteger(quantityMilli) || !Number.isSafeInteger(priceCents) || quantityMilli < 0 || priceCents < 0) throw new Error('Se esperaban milésimas y centavos enteros')
  return Number((BigInt(quantityMilli) * BigInt(priceCents) + 500n) / 1000n)
}
