import { ObjectId } from "mongodb";

import { getScanJobsCollection, getScanRunsCollection } from "@/lib/db/collections";
import { env } from "@/lib/env";
import type { JobTrigger, ScanJob } from "@/types/domain";

let lastRoundRobinSiteId: string | null = null;

export async function enqueueScanJob(siteId: ObjectId, trigger: JobTrigger): Promise<ScanJob> {
  const jobs = await getScanJobsCollection();
  const existing = await jobs.findOne({
    siteId,
    status: { $in: ["pending", "running"] }
  });

  if (existing) {
    return existing;
  }

  const now = new Date();

  const job: ScanJob = {
    siteId,
    trigger,
    status: "pending",
    cancelRequestedAt: null,
    scheduledAt: now,
    createdAt: now,
    updatedAt: now,
    startedAt: null,
    finishedAt: null,
    error: null
  };

  const result = await jobs.insertOne(job);
  return {
    ...job,
    _id: result.insertedId
  };
}

export async function claimNextPendingJob(): Promise<ScanJob | null> {
  const jobs = await getScanJobsCollection();
  const firstClaimAttempt = await claimPendingJobRoundRobin(jobs, new Date());
  if (firstClaimAttempt) {
    return firstClaimAttempt;
  }

  const recoveryThresholdMs = Math.min(
    env.WORKER_STALE_JOB_THRESHOLD_MS,
    env.WORKER_HEARTBEAT_INTERVAL_MS * 2
  );
  const recovered = await recoverStaleRunningJobs(recoveryThresholdMs);
  if (recovered.replacementJobsQueued === 0) {
    return null;
  }

  return claimPendingJobRoundRobin(jobs, new Date());
}

async function claimPendingJobRoundRobin(
  jobs: Awaited<ReturnType<typeof getScanJobsCollection>>,
  now: Date
): Promise<ScanJob | null> {
  const candidateSiteDocs = await jobs
    .aggregate<{ _id: ObjectId; earliestScheduledAt: Date }>([
      {
        $match: {
          status: "pending",
          scheduledAt: { $lte: now }
        }
      },
      {
        $sort: {
          scheduledAt: 1
        }
      },
      {
        $group: {
          _id: "$siteId",
          earliestScheduledAt: { $first: "$scheduledAt" }
        }
      },
      {
        $sort: {
          earliestScheduledAt: 1
        }
      }
    ])
    .toArray();

  const candidateSiteIds = candidateSiteDocs
    .map((doc) => doc._id)
    .filter((value): value is ObjectId => value instanceof ObjectId);

  if (candidateSiteIds.length === 0) {
    return null;
  }

  let orderedSiteIds = candidateSiteIds;
  if (candidateSiteIds.length > 1 && lastRoundRobinSiteId) {
    const lastIndex = candidateSiteIds.findIndex((siteId) => siteId.toHexString() === lastRoundRobinSiteId);
    if (lastIndex >= 0) {
      const rotateAt = (lastIndex + 1) % candidateSiteIds.length;
      orderedSiteIds = candidateSiteIds.slice(rotateAt).concat(candidateSiteIds.slice(0, rotateAt));
    }
  }

  for (const siteId of orderedSiteIds) {
    const claimed = await jobs.findOneAndUpdate(
      {
        status: "pending",
        scheduledAt: { $lte: now },
        siteId
      },
      {
        $set: {
          status: "running",
          cancelRequestedAt: null,
          startedAt: now,
          finishedAt: null,
          error: null,
          updatedAt: now
        }
      },
      {
        sort: {
          scheduledAt: 1
        },
        returnDocument: "after"
      }
    );

    if (claimed) {
      lastRoundRobinSiteId = siteId.toHexString();
      return claimed;
    }
  }

  return null;
}

export async function countRunningJobs(): Promise<number> {
  const jobs = await getScanJobsCollection();
  return jobs.countDocuments({ status: "running" });
}

export async function touchRunningJob(jobId: ObjectId): Promise<void> {
  const jobs = await getScanJobsCollection();
  await jobs.updateOne(
    { _id: jobId, status: "running" },
    {
      $set: {
        updatedAt: new Date()
      }
    }
  );
}

export async function recoverStaleRunningJobs(
  staleAfterMs: number
): Promise<{ staleJobsFailed: number; replacementJobsQueued: number; runsCancelled: number }> {
  const jobs = await getScanJobsCollection();
  const runs = await getScanRunsCollection();
  const cutoff = new Date(Date.now() - staleAfterMs);

  const staleJobs = await jobs
    .find(
      {
        status: "running",
        updatedAt: { $lte: cutoff }
      },
      {
        projection: {
          _id: 1,
          siteId: 1,
          trigger: 1
        }
      }
    )
    .toArray();

  if (staleJobs.length === 0) {
    return {
      staleJobsFailed: 0,
      replacementJobsQueued: 0,
      runsCancelled: 0
    };
  }

  let staleJobsFailed = 0;
  let replacementJobsQueued = 0;
  const recoveredJobIds: ObjectId[] = [];

  for (const staleJob of staleJobs) {
    if (!(staleJob._id instanceof ObjectId) || !(staleJob.siteId instanceof ObjectId)) {
      continue;
    }

    const now = new Date();

    const updated = await jobs.findOneAndUpdate(
      {
        _id: staleJob._id,
        status: "running",
        updatedAt: { $lte: cutoff }
      },
      {
        $set: {
          status: "failed",
          cancelRequestedAt: null,
          finishedAt: now,
          updatedAt: now,
          error: "Worker stopped heartbeating; replacement job queued"
        }
      },
      {
        returnDocument: "after"
      }
    );

    if (!updated) {
      continue;
    }

    staleJobsFailed += 1;
    recoveredJobIds.push(staleJob._id);

    const activeForSite = await jobs.findOne({
      siteId: staleJob.siteId,
      status: { $in: ["pending", "running"] }
    });

    if (activeForSite) {
      continue;
    }

    const replacementJob: ScanJob = {
      siteId: staleJob.siteId,
      trigger: staleJob.trigger,
      status: "pending",
      cancelRequestedAt: null,
      scheduledAt: now,
      createdAt: now,
      updatedAt: now,
      startedAt: null,
      finishedAt: null,
      error: null
    };

    await jobs.insertOne(replacementJob);
    replacementJobsQueued += 1;
  }

  let runsCancelled = 0;
  if (recoveredJobIds.length > 0) {
    const runsResult = await runs.updateMany(
      {
        jobId: { $in: recoveredJobIds },
        status: "running"
      },
      {
        $set: {
          status: "cancelled",
          finishedAt: new Date()
        }
      }
    );
    runsCancelled = runsResult.modifiedCount;
  }

  return {
    staleJobsFailed,
    replacementJobsQueued,
    runsCancelled
  };
}

export async function markJobComplete(jobId: ObjectId, status: "succeeded" | "failed" | "cancelled", error?: string): Promise<void> {
  const jobs = await getScanJobsCollection();
  const updates: Record<string, unknown> = {
    status,
    finishedAt: new Date(),
    updatedAt: new Date(),
    error: error ?? null
  };

  if (status !== "cancelled") {
    updates.cancelRequestedAt = null;
  }

  const filter =
    status === "cancelled"
      ? { _id: jobId }
      : {
          _id: jobId,
          status: { $ne: "cancelled" }
        };

  await jobs.updateOne(
    filter,
    {
      $set: updates
    }
  );
}
