/** One precision rule for edited field values and the drafts that represent them. */
export function roundNumber(value: number | null, decimals?: number) {
  return value === null || decimals === undefined ? value : Number(value.toFixed(decimals))
}
