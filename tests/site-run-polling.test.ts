import { describe, expect, test } from "vitest";

import {
  createInitialSiteRunSnapshot,
  createSiteRunSnapshotFromResponse,
  mergeRunRecords,
  shouldPollSiteRun
} from "@/lib/site-run-polling";

describe("site run polling helpers", () => {
  test("does not poll when the latest run is complete and there is no active job", () => {
    const snapshot = createInitialSiteRunSnapshot({
      initialRun: {
        status: "succeeded",
        pagesProcessed: 12
      }
    });

    expect(shouldPollSiteRun(snapshot)).toBe(false);
  });

  test("polls while a job is pending even before a run document exists", () => {
    const snapshot = createInitialSiteRunSnapshot({
      initialHasActiveJob: true,
      initialActiveJobStatus: "pending"
    });

    expect(shouldPollSiteRun(snapshot)).toBe(true);
  });

  test("polls when the latest run is still marked running", () => {
    const snapshot = createInitialSiteRunSnapshot({
      initialRun: {
        status: "running",
        pagesProcessed: 4
      }
    });

    expect(shouldPollSiteRun(snapshot)).toBe(true);
  });

  test("merges partial run payloads without dropping prior fields", () => {
    const merged = mergeRunRecords(
      {
        status: "running",
        pagesProcessed: 4,
        pagesDiscovered: 10,
        summaryMetrics: {
          totalPages: 10,
          totalRelevantPages: 3
        }
      },
      {
        pagesRelevant: 5,
        summaryMetrics: {
          pagesCompetitorOnly: 2
        }
      }
    );

    expect(merged).toEqual({
      status: "running",
      pagesProcessed: 4,
      pagesDiscovered: 10,
      pagesRelevant: 5,
      summaryMetrics: {
        totalPages: 10,
        totalRelevantPages: 3,
        pagesCompetitorOnly: 2
      }
    });
  });

  test("stops polling after the active job clears and the latest run is complete", () => {
    const previous = createInitialSiteRunSnapshot({
      initialRun: {
        status: "running",
        pagesProcessed: 2
      },
      initialHasActiveJob: true
    });

    const next = createSiteRunSnapshotFromResponse(previous, {
      items: [
        {
          status: "succeeded",
          pagesProcessed: 10
        }
      ],
      hasActiveJob: false,
      activeJobStatus: null
    });

    expect(next.hasActiveJob).toBe(false);
    expect(next.activeJobStatus).toBeNull();
    expect(next.run).toMatchObject({
      status: "succeeded",
      pagesProcessed: 10
    });
    expect(shouldPollSiteRun(next)).toBe(false);
  });
});
