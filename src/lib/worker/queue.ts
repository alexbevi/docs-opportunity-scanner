import { ObjectId } from "mongodb";

import { getScanJobsCollection } from "@/lib/db/collections";
import type { JobTrigger, ScanJob } from "@/types/domain";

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
  const now = new Date();

  const result = await jobs.findOneAndUpdate(
    {
      status: "pending",
      scheduledAt: { $lte: now }
    },
    {
      $set: {
        status: "running",
        startedAt: now,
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

  return result;
}

export async function markJobComplete(jobId: ObjectId, status: "succeeded" | "failed" | "cancelled", error?: string): Promise<void> {
  const jobs = await getScanJobsCollection();
  await jobs.updateOne(
    { _id: jobId },
    {
      $set: {
        status,
        finishedAt: new Date(),
        updatedAt: new Date(),
        ...(error ? { error } : {})
      }
    }
  );
}
