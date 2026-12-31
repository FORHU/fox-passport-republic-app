/** What someone typed as a rate: 0 to 100 with at most 2 decimals, or null. */
export function parsePercent(text: string): number | null {
  const typed = text.trim().replace(/\s*%$/, "");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(typed)) return null;
  const value = Number(typed);
  return value <= 100 ? value : null;
}
