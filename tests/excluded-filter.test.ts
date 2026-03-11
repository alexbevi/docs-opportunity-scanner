import { describe, expect, test } from "vitest";

import { applyExcludedSnapshotFilter, normalizeExcludedFilter } from "@/lib/snapshots/excluded-filter";

describe("excluded snapshot filter", () => {
  test("defaults to hiding excluded snapshots", () => {
    expect(normalizeExcludedFilter(undefined)).toBe("hide");
    expect(normalizeExcludedFilter("")).toBe("hide");
  });

  test("adds a hide filter by default", () => {
    const query: Record<string, unknown> = {};

    const filter = applyExcludedSnapshotFilter(query, undefined);

    expect(filter).toBe("hide");
    expect(query).toEqual({
      excluded: { $ne: true }
    });
  });

  test("can request excluded snapshots only", () => {
    const query: Record<string, unknown> = {};

    const filter = applyExcludedSnapshotFilter(query, "only");

    expect(filter).toBe("only");
    expect(query).toEqual({
      excluded: true
    });
  });

  test("can include excluded snapshots without filtering", () => {
    const query: Record<string, unknown> = {};

    const filter = applyExcludedSnapshotFilter(query, "include");

    expect(filter).toBe("include");
    expect(query).toEqual({});
  });
});
