/** Reglas de contraseña de la spec 002 (CA8): el main las valida y el renderer las muestra. */
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128

/** Texto comparable: sin espacios a los lados, sin mayúsculas ni acentos. */
export function comparableKey(text: string): string {
  return text
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export interface PasswordProblems {
  password?: string
  confirmation?: string
}

/** Problemas por campo; un objeto vacío significa que la contraseña es válida. */
export function passwordProblems(input: { password: string; confirmation: string; name: string }): PasswordProblems {
  const problems: PasswordProblems = {}
  const length = [...input.password].length
  if (length < PASSWORD_MIN) problems.password = `Escribe al menos ${PASSWORD_MIN} caracteres.`
  else if (length > PASSWORD_MAX) problems.password = `Usa como máximo ${PASSWORD_MAX} caracteres.`
  else if (comparableKey(input.password) === comparableKey(input.name)) problems.password = 'No puede ser igual al nombre del perfil.'
  if (input.confirmation !== input.password) problems.confirmation = 'No coincide con la contraseña nueva.'
  return problems
}
