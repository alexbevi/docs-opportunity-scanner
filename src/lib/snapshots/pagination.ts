export type SnapshotPageSizeParam = "25" | "50" | "100" | "all";

export interface SnapshotPagination {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number | null;
  pageSizeParam: SnapshotPageSizeParam;
  skip: number;
  startItem: number;
  endItem: number;
}

function normalizePositiveInteger(value: string | null | undefined): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }

  return parsed;
}

export function normalizeSnapshotPageSize(value: string | null | undefined): SnapshotPageSizeParam {
  if (value === "50" || value === "100" || value === "all") {
    return value;
  }

  return "25";
}

export function getSnapshotPagination(
  totalItems: number,
  pageParam: string | null | undefined,
  pageSizeParam: string | null | undefined
): SnapshotPagination {
  const normalizedPageSize = normalizeSnapshotPageSize(pageSizeParam);
  const requestedPage = normalizePositiveInteger(pageParam);
  const pageSize =
    normalizedPageSize === "all" ? null : Number.parseInt(normalizedPageSize, 10);

  const totalPages =
    pageSize === null ? 1 : Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const skip = pageSize === null ? 0 : (page - 1) * pageSize;
  const startItem = totalItems === 0 ? 0 : skip + 1;
  const endItem =
    totalItems === 0 ? 0 : pageSize === null ? totalItems : Math.min(totalItems, skip + pageSize);

  return {
    page,
    totalPages,
    totalItems,
    pageSize,
    pageSizeParam: normalizedPageSize,
    skip,
    startItem,
    endItem
  };
}
