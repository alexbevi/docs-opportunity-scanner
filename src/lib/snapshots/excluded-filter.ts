export type ExcludedFilter = "hide" | "include" | "only";

export function normalizeExcludedFilter(value: string | null | undefined): ExcludedFilter {
  if (value === "include" || value === "only") {
    return value;
  }

  return "hide";
}

export function applyExcludedSnapshotFilter(
  query: Record<string, unknown>,
  value: string | null | undefined
): ExcludedFilter {
  const filter = normalizeExcludedFilter(value);

  if (filter === "hide") {
    query.excluded = { $ne: true };
  } else if (filter === "only") {
    query.excluded = true;
  }

  return filter;
}
