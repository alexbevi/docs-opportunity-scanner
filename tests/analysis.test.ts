import { describe, expect, test } from "vitest";

import { classifyPage } from "@/lib/analysis/classification";
import { computeSnapshotDiff } from "@/lib/analysis/diff";
import { analyzeMentions } from "@/lib/analysis/mentions";

describe("mention analysis", () => {
  test("counts primary and competitor mentions", () => {
    const markdown =
      "MongoDB works with Postgres. MongoDB Atlas can complement PostgreSQL and Redis in hybrid architectures.";

    const result = analyzeMentions(markdown);

    expect(result.mentionCounts.mongodb).toBeGreaterThanOrEqual(2);
    expect(result.mentionCounts.postgresql).toBeGreaterThanOrEqual(2);
    expect(result.mentionCounts.redis).toBe(1);
  });

  test("avoids substring false positives", () => {
    const markdown = "The mongooses moved quickly across the savanna.";
    const result = analyzeMentions(markdown);

    expect(result.mentionCounts.mongodb).toBe(0);
  });
});

describe("classification", () => {
  test("labels exclusive/comparative/absent", () => {
    expect(classifyPage({ mongodb: 3, postgresql: 0 })).toEqual({
      classification: "exclusive",
      competitorOnly: false
    });

    expect(classifyPage({ mongodb: 1, postgresql: 1 })).toEqual({
      classification: "comparative",
      competitorOnly: false
    });

    expect(classifyPage({ mongodb: 0, postgresql: 2 })).toEqual({
      classification: "absent",
      competitorOnly: true
    });
  });
});

describe("snapshot diff", () => {
  test("captures line and mention deltas", () => {
    const previous = "MongoDB supports vector search.\nUse Atlas for cloud.";
    const current = "MongoDB supports vector search and analytics.\nUse Atlas for cloud.\nCompare with Postgres.";

    const diff = computeSnapshotDiff(
      previous,
      current,
      { mongodb: 1, postgresql: 0 },
      { mongodb: 1, postgresql: 1 }
    );

    expect(diff.changed).toBe(true);
    expect(diff.addedLines).toBeGreaterThan(0);
    expect(diff.mentionDelta.postgresql).toBe(1);
  });
});
