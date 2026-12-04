export function filterByBudget(items, budget) {
  if (budget === null || budget === undefined || budget === "") return items;
  if (typeof budget !== "number" || !Number.isFinite(budget) || budget < 0) return items;
  return items.filter(
    (item) => item.price === null || item.price === undefined || item.price <= budget,
  );
}
