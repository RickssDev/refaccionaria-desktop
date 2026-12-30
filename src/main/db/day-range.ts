/** Un día, de medianoche a medianoche, con la hora de la PC. */
export function dayRange(date: string): { from: number; to: number } {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  return { from: new Date(year, month - 1, day).getTime(), to: new Date(year, month - 1, day + 1).getTime() }
}
