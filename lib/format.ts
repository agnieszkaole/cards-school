/** Polska odmiana liczebnika: plural(3, "gracz", "graczy", "graczy"). */
export function plural(count: number, one: string, few: string, many: string): string {
  if (count === 1) return one;
  const tens = count % 100;
  const units = count % 10;
  return units >= 2 && units <= 4 && (tens < 12 || tens > 14) ? few : many;
}

/** Liczba z przecinkiem, bez zbędnych zer: 12.50 → "12,5". */
export const num = (value: number, digits = 1): string =>
  value.toLocaleString("pl-PL", { maximumFractionDigits: digits });

export const pct = (value: number, digits = 1): string => `${num(value, digits)}%`;
