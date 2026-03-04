import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  ensureIndexesMock,
  ensureGlobalRulesetMock,
  processScanJobMock,
  isScanCancelledErrorMock,
  countRunningJobsMock,
  claimNextPendingJobMock,
  markJobCompleteMock,
  recoverStaleRunningJobsMock,
  touchRunningJobMock,
  envMock
} = vi.hoisted(() => ({
  ensureIndexesMock: vi.fn(),
  ensureGlobalRulesetMock: vi.fn(),
  processScanJobMock: vi.fn(),
  isScanCancelledErrorMock: vi.fn(),
  countRunningJobsMock: vi.fn(),
  claimNextPendingJobMock: vi.fn(),
  markJobCompleteMock: vi.fn(),
  recoverStaleRunningJobsMock: vi.fn(),
  touchRunningJobMock: vi.fn(),
  envMock: {
    WORKER_CONCURRENCY: 2,
    WORKER_STALE_JOB_THRESHOLD_MS: 45_000,
    WORKER_HEARTBEAT_INTERVAL_MS: 15_000,
    WORKER_POLL_INTERVAL_MS: 10,
    WORKER_IDLE_LOG_INTERVAL_CYCLES: 1
  }
}));

vi.mock("@/lib/db/indexes", () => ({
  ensureIndexes: ensureIndexesMock
}));

vi.mock("@/lib/rules/defaults", () => ({
  ensureGlobalRuleset: ensureGlobalRulesetMock
}));

vi.mock("@/lib/env", () => ({
  env: envMock
}));

vi.mock("@/lib/worker/process-job", () => ({
  processScanJob: processScanJobMock
}));

vi.mock("@/lib/worker/cancellation", () => ({
  isScanCancelledError: isScanCancelledErrorMock
}));

vi.mock("@/lib/worker/queue", () => ({
  countRunningJobs: countRunningJobsMock,
  claimNextPendingJob: claimNextPendingJobMock,
  markJobComplete: markJobCompleteMock,
  recoverStaleRunningJobs: recoverStaleRunningJobsMock,
  touchRunningJob: touchRunningJobMock
}));

import { runWorkerCycle, runWorkerLoop } from "@/lib/worker/runner";

describe("worker runner startup recovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ensureIndexesMock.mockResolvedValue(undefined);
    ensureGlobalRulesetMock.mockResolvedValue(undefined);
    processScanJobMock.mockResolvedValue({
      pagesDiscovered: 1,
      pagesProcessed: 1,
      pagesRelevant: 1,
      pagesErrored: 0
    });
    isScanCancelledErrorMock.mockReturnValue(false);
    countRunningJobsMock.mockResolvedValue(0);
    claimNextPendingJobMock.mockResolvedValue(null);
    markJobCompleteMock.mockResolvedValue(undefined);
    recoverStaleRunningJobsMock.mockResolvedValue({
      staleJobsFailed: 0,
      replacementJobsQueued: 0,
      runsCancelled: 0
    });
    touchRunningJobMock.mockResolvedValue(undefined);
  });

  test("uses explicit recovery threshold override in a worker cycle", async () => {
    await runWorkerCycle({ recoveryThresholdMs: 0 });

    expect(recoverStaleRunningJobsMock).toHaveBeenCalledWith(0);
  });

  test("forces immediate recovery on startup when multiple jobs are already running", async () => {
    const stopError = new Error("stop loop");
    countRunningJobsMock.mockResolvedValueOnce(2).mockRejectedValueOnce(stopError);

    await expect(runWorkerLoop()).rejects.toThrow("stop loop");
    expect(recoverStaleRunningJobsMock).toHaveBeenCalledWith(0);
  });

  test("keeps normal recovery threshold on startup with only one running job", async () => {
    const stopError = new Error("stop loop");
    countRunningJobsMock.mockResolvedValueOnce(1).mockRejectedValueOnce(stopError);

    await expect(runWorkerLoop()).rejects.toThrow("stop loop");
    expect(recoverStaleRunningJobsMock).toHaveBeenCalledWith(30_000);
  });

  test("processes claimed jobs up to concurrency limit", async () => {
    const firstJobId = new ObjectId();
    const secondJobId = new ObjectId();
    const firstSiteId = new ObjectId();
    const secondSiteId = new ObjectId();

    claimNextPendingJobMock
      .mockResolvedValueOnce({ _id: firstJobId, siteId: firstSiteId, trigger: "manual" })
      .mockResolvedValueOnce({ _id: secondJobId, siteId: secondSiteId, trigger: "manual" });

    const processed = await runWorkerCycle();

    expect(processed).toBe(2);
    expect(claimNextPendingJobMock).toHaveBeenCalledTimes(2);
    expect(markJobCompleteMock).toHaveBeenCalledTimes(2);
  });
});
