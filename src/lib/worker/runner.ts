import { ensureIndexes } from "@/lib/db/indexes";
import { env } from "@/lib/env";
import { ensureGlobalRuleset } from "@/lib/rules/defaults";
import { isScanCancelledError } from "@/lib/worker/cancellation";
import { processScanJob } from "@/lib/worker/process-job";
import {
  countRunningJobs,
  claimNextPendingJob,
  markJobComplete,
  recoverStaleRunningJobs,
  touchRunningJob
} from "@/lib/worker/queue";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RunWorkerCycleOptions {
  recoveryThresholdMs?: number;
}

async function handleClaimedJob(job: NonNullable<Awaited<ReturnType<typeof claimNextPendingJob>>>): Promise<boolean> {
  if (!job._id) {
    return false;
  }

  const jobId = job._id.toHexString();
  const siteId = job.siteId.toHexString();
  const startedAt = Date.now();
  let lastHeartbeatAt = 0;
  let lastLoggedFetched = -1;
  let lastLoggedProcessed = -1;
  let lastLoggedRelevant = -1;
  let lastLoggedErrored = -1;
  let lastDiscoveryLogAt = 0;
  let lastDiscoveryStage = "";
  let lastDiscoveryDiscovered = -1;

  console.info(`[worker] Claimed job ${jobId} for site ${siteId} (${job.trigger})`);

  const writeHeartbeat = async (force: boolean): Promise<void> => {
    const now = Date.now();
    if (!force && now - lastHeartbeatAt < env.WORKER_HEARTBEAT_INTERVAL_MS / 2) {
      return;
    }

    await touchRunningJob(job._id!);
    lastHeartbeatAt = now;
  };

  const heartbeatTimer = setInterval(() => {
    void writeHeartbeat(true).catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[worker] Heartbeat failed for job ${jobId}: ${message}`);
    });
  }, env.WORKER_HEARTBEAT_INTERVAL_MS);

  try {
    const run = await processScanJob(job, {
      onProgress: async (progress) => {
        await writeHeartbeat(false);

        if (progress.phase === "discovery") {
          const stage = progress.discoveryStage ?? "discovery";
          const nowMs = Date.now();
          const shouldLogDiscovery =
            stage === "complete" ||
            stage !== lastDiscoveryStage ||
            progress.pagesDiscovered - lastDiscoveryDiscovered >= 5 ||
            nowMs - lastDiscoveryLogAt >= 2000;

          if (!shouldLogDiscovery) {
            return;
          }

          const progressUrl = progress.currentUrl ? ` · ${progress.currentUrl}` : "";
          if (stage === "robots") {
            console.info(`[worker] Job ${jobId} discovery[robots]: loading robots.txt`);
          } else if (stage === "sitemap") {
            console.info(
              `[worker] Job ${jobId} discovery[sitemap]: ${progress.pagesDiscovered} URL(s), ` +
                `${progress.discoveryVisitedSitemaps ?? 0} sitemap(s) scanned, ` +
                `${progress.discoveryQueuedSitemaps ?? 0} queued${progressUrl}`
            );
          } else if (stage === "crawl") {
            console.info(
              `[worker] Job ${jobId} discovery[crawl]: ${progress.pagesDiscovered} URL(s), ` +
                `${progress.discoveryVisitedPages ?? 0} page(s) visited, ` +
                `${progress.discoveryQueuedPages ?? 0} queued${progressUrl}`
            );
          } else if (stage === "complete") {
            console.info(
              `[worker] Job ${jobId} discovery complete: ${progress.pagesDiscovered} URL(s) ` +
                `(sitemap=${progress.discoverySitemapCount ?? 0}, crawl=${progress.discoveryCrawlCount ?? 0})`
            );
          } else {
            console.info(`[worker] Job ${jobId} discovery: ${progress.pagesDiscovered} URL(s)${progressUrl}`);
          }

          lastDiscoveryLogAt = nowMs;
          lastDiscoveryStage = stage;
          lastDiscoveryDiscovered = progress.pagesDiscovered;
          return;
        }

        const progressChanged =
          progress.pagesFetched !== lastLoggedFetched ||
          progress.pagesProcessed !== lastLoggedProcessed ||
          progress.pagesRelevant !== lastLoggedRelevant ||
          progress.pagesErrored !== lastLoggedErrored;

        const shouldLog =
          progress.pagesProcessed >= progress.pagesDiscovered || progressChanged;

        if (!shouldLog) {
          return;
        }

        const progressUrl = progress.currentUrl ? ` · ${progress.currentUrl}` : "";
        console.info(
          `[worker] Job ${jobId} progress: ${progress.pagesFetched}/${progress.pagesDiscovered} fetched, ` +
            `${progress.pagesProcessed}/${progress.pagesDiscovered} processed, ` +
            `${progress.pagesRelevant} relevant, ${progress.pagesErrored} errors${progressUrl}`
        );

        lastLoggedFetched = progress.pagesFetched;
        lastLoggedProcessed = progress.pagesProcessed;
        lastLoggedRelevant = progress.pagesRelevant;
        lastLoggedErrored = progress.pagesErrored;
      }
    });

    await markJobComplete(job._id, "succeeded");
    const elapsedSeconds = ((Date.now() - startedAt) / 1000).toFixed(1);
    console.info(
      `[worker] Job ${jobId} completed in ${elapsedSeconds}s ` +
        `(${run.pagesProcessed}/${run.pagesDiscovered} processed, ${run.pagesRelevant} relevant, ${run.pagesErrored} errors)`
    );
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const elapsedSeconds = ((Date.now() - startedAt) / 1000).toFixed(1);

    if (isScanCancelledError(error)) {
      await markJobComplete(job._id, "cancelled", message);
      console.info(`[worker] Job ${jobId} cancelled after ${elapsedSeconds}s`);
      return true;
    }

    await markJobComplete(job._id, "failed", message);
    console.error(`[worker] Job ${jobId} failed in ${elapsedSeconds}s: ${message}`);
    return true;
  } finally {
    clearInterval(heartbeatTimer);
  }
}

export async function runWorkerCycle(options: RunWorkerCycleOptions = {}): Promise<number> {
  await ensureIndexes();
  await ensureGlobalRuleset();

  const recoveryThresholdMs =
    options.recoveryThresholdMs ??
    Math.min(env.WORKER_STALE_JOB_THRESHOLD_MS, env.WORKER_HEARTBEAT_INTERVAL_MS * 2);
  const recovered = await recoverStaleRunningJobs(recoveryThresholdMs);
  if (recovered.staleJobsFailed > 0 || recovered.replacementJobsQueued > 0 || recovered.runsCancelled > 0) {
    console.warn(
      `[worker] Recovered stale jobs: failed=${recovered.staleJobsFailed}, queued replacements=${recovered.replacementJobsQueued}, cancelled stale runs=${recovered.runsCancelled}`
    );
  }

  const claims: Array<NonNullable<Awaited<ReturnType<typeof claimNextPendingJob>>>> = [];
  for (let index = 0; index < env.WORKER_CONCURRENCY; index += 1) {
    const job = await claimNextPendingJob();
    if (!job || !job._id) {
      break;
    }
    claims.push(job);
  }

  if (claims.length === 0) {
    return 0;
  }

  const results = await Promise.all(claims.map((job) => handleClaimedJob(job)));
  return results.filter(Boolean).length;
}

export async function runWorkerLoop(): Promise<void> {
  console.info(
    `[worker] Starting loop (poll=${env.WORKER_POLL_INTERVAL_MS}ms, concurrency=${env.WORKER_CONCURRENCY}, ` +
      `staleThreshold=${env.WORKER_STALE_JOB_THRESHOLD_MS}ms)`
  );

  const startupRunningJobs = await countRunningJobs();
  const shouldForceStartupRecovery = startupRunningJobs > 1;
  if (shouldForceStartupRecovery) {
    console.info(
      `[worker] Startup recovery: reclaiming ${startupRunningJobs} running job(s) for round-robin dispatch ` +
        `(concurrency=${env.WORKER_CONCURRENCY})`
    );
  }

  let idleCycles = 0;
  let waitingCycles = 0;
  let isFirstCycle = true;

  while (true) {
    const processed = await runWorkerCycle({
      recoveryThresholdMs: isFirstCycle && shouldForceStartupRecovery ? 0 : undefined
    });
    isFirstCycle = false;

    if (processed > 0) {
      idleCycles = 0;
      waitingCycles = 0;
      console.info(`[worker] Cycle complete: processed ${processed} job(s)`);
    } else {
      const runningJobs = await countRunningJobs();

      if (runningJobs > 0) {
        idleCycles = 0;
        waitingCycles += 1;
        if (waitingCycles === 1 || waitingCycles % env.WORKER_IDLE_LOG_INTERVAL_CYCLES === 0) {
          console.info(
            `[worker] Waiting: no claimable pending jobs for this worker (${runningJobs} job(s) already running)`
          );
        }
      } else {
        waitingCycles = 0;
        idleCycles += 1;
        if (idleCycles === 1 || idleCycles % env.WORKER_IDLE_LOG_INTERVAL_CYCLES === 0) {
          console.info(`[worker] Idle: no pending jobs (idleCycles=${idleCycles})`);
        }
      }
    }

    await sleep(env.WORKER_POLL_INTERVAL_MS);
  }
}
