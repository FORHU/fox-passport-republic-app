// The venue API stores categories such as beach_resort. "all" is a UI filter.
export function venueCategoryParams(category: string): Record<string, string> {
  const value = category
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return !value || value === "all" ? {} : { category: value };
}
