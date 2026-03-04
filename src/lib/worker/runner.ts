import { ensureIndexes } from "@/lib/db/indexes";
import { env } from "@/lib/env";
import { ensureGlobalRuleset } from "@/lib/rules/defaults";
import { processScanJob } from "@/lib/worker/process-job";
import { claimNextPendingJob, markJobComplete } from "@/lib/worker/queue";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function handleOneJob(): Promise<boolean> {
  const job = await claimNextPendingJob();
  if (!job || !job._id) {
    return false;
  }

  try {
    await processScanJob(job);
    await markJobComplete(job._id, "succeeded");
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await markJobComplete(job._id, "failed", message);
    return true;
  }
}

export async function runWorkerCycle(): Promise<number> {
  await ensureIndexes();
  await ensureGlobalRuleset();

  let processed = 0;

  for (let index = 0; index < env.WORKER_CONCURRENCY; index += 1) {
    const didProcess = await handleOneJob();
    if (didProcess) {
      processed += 1;
    }
  }

  return processed;
}

export async function runWorkerLoop(): Promise<void> {
  while (true) {
    await runWorkerCycle();
    await sleep(env.WORKER_POLL_INTERVAL_MS);
  }
}
