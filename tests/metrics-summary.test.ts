import { describe, expect, test } from "vitest";

import { summarizeRunFromPages } from "@/lib/analysis/metrics";

describe("run summary metrics", () => {
  test("computes total/relevant pages and match details", () => {
    const summary = summarizeRunFromPages(
      [
        {
          mentionCounts: { mongodb: 2, postgresql: 1, redis: 0 },
          classification: "comparative",
          competitorOnly: false,
          ruleMatches: ["mongo-comparative"]
        },
        {
          mentionCounts: { mongodb: 0, postgresql: 1, redis: 1 },
          classification: "absent",
          competitorOnly: true,
          ruleMatches: ["competitor-without-mongo"]
        }
      ],
      {
        totalPages: 10
      }
    );

    expect(summary.totalPages).toBe(10);
    expect(summary.totalRelevantPages).toBe(2);
    expect(summary.relevantPageRate).toBe(0.2);
    expect(summary.matchDetails.pagesWithTech.mongodb).toBe(1);
    expect(summary.matchDetails.pagesWithTech.postgresql).toBe(2);
    expect(summary.matchDetails.ruleMatches["mongo-comparative"]).toBe(1);
    expect(summary.matchDetails.ruleMatches["competitor-without-mongo"]).toBe(1);
  });
});
