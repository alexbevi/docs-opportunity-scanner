import { describe, expect, test } from "vitest";

import { getSnapshotPagination, normalizeSnapshotPageSize } from "@/lib/snapshots/pagination";

describe("snapshot pagination", () => {
  test("defaults to page size 25 and page 1", () => {
    const pagination = getSnapshotPagination(80, undefined, undefined);

    expect(normalizeSnapshotPageSize(undefined)).toBe("25");
    expect(pagination).toMatchObject({
      page: 1,
      totalPages: 4,
      pageSize: 25,
      pageSizeParam: "25",
      skip: 0,
      startItem: 1,
      endItem: 25
    });
  });

  test("supports page sizes 50 and 100", () => {
    expect(getSnapshotPagination(80, "2", "50")).toMatchObject({
      page: 2,
      totalPages: 2,
      pageSize: 50,
      pageSizeParam: "50",
      skip: 50,
      startItem: 51,
      endItem: 80
    });

    expect(getSnapshotPagination(80, "1", "100")).toMatchObject({
      page: 1,
      totalPages: 1,
      pageSize: 100,
      pageSizeParam: "100",
      skip: 0,
      startItem: 1,
      endItem: 80
    });
  });

  test("supports all results on a single page", () => {
    const pagination = getSnapshotPagination(80, "3", "all");

    expect(pagination).toMatchObject({
      page: 1,
      totalPages: 1,
      pageSize: null,
      pageSizeParam: "all",
      skip: 0,
      startItem: 1,
      endItem: 80
    });
  });

  test("clamps invalid or oversized page numbers", () => {
    expect(getSnapshotPagination(80, "-5", "25").page).toBe(1);
    expect(getSnapshotPagination(80, "99", "25").page).toBe(4);
  });

  test("handles empty result sets", () => {
    const pagination = getSnapshotPagination(0, "4", "25");

    expect(pagination).toMatchObject({
      page: 1,
      totalPages: 1,
      totalItems: 0,
      startItem: 0,
      endItem: 0
    });
  });
});
