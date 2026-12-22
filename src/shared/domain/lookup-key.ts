/**
 * Clave normalizada para buscar y para no repetir códigos y nombres (CA2, CA5): sin acentos ni
 * mayúsculas, `×` como `x`, y solo letras y números. «BD-FT150» y «bd ft150» dan la misma clave.
 */
export function lookupKey(text: string): string {
  return text
    .normalize('NFKD')
    .replaceAll('×', 'x')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
}

/** Palabras de una búsqueda; las que no tienen letras ni números se descartan. */
export function lookupWords(text: string): string[] {
  return text.split(/\s+/).map(lookupKey).filter(Boolean)
}
