import { env } from "@/lib/env";
import { ensureAppSetup } from "@/lib/api/bootstrap";
import { getScanRunsCollection, getSitesCollection } from "@/lib/db/collections";
import { runWorkerLoop } from "@/lib/worker/runner";

const lastProgressByRunId = new Map<string, string>();

async function logLiveRunProgressSnapshot(): Promise<void> {
  const runs = await getScanRunsCollection();
  const runningRuns = await runs
    .find(
      { status: "running" },
      {
        projection: {
          _id: 1,
          siteId: 1,
          pagesDiscovered: 1,
          pagesFetched: 1,
          pagesProcessed: 1,
          pagesRelevant: 1,
          pagesErrored: 1
        }
      }
    )
    .toArray();

  const activeRunIds = new Set<string>();
  if (runningRuns.length === 0) {
    lastProgressByRunId.clear();
    return;
  }

  const sites = await getSitesCollection();
  const siteDocs = await sites
    .find(
      { _id: { $in: runningRuns.map((run) => run.siteId) } },
      {
        projection: {
          _id: 1,
          name: 1
        }
      }
    )
    .toArray();
  const siteNameById = new Map(
    siteDocs
      .filter((site) => site._id)
      .map((site) => [site._id!.toHexString(), site.name] as const)
  );

  for (const run of runningRuns) {
    const runId = run._id?.toHexString();
    if (!runId) {
      continue;
    }

    activeRunIds.add(runId);
    const signature = [
      run.pagesDiscovered,
      run.pagesFetched,
      run.pagesProcessed,
      run.pagesRelevant,
      run.pagesErrored
    ].join("|");

    if (lastProgressByRunId.get(runId) === signature) {
      continue;
    }

    lastProgressByRunId.set(runId, signature);

    const siteId = run.siteId.toHexString();
    const siteLabel = siteNameById.get(siteId) ?? siteId;
    console.log(
      `[worker] Progress snapshot: run=${runId} site=${siteLabel} ` +
        `${run.pagesFetched}/${run.pagesDiscovered} fetched, ` +
        `${run.pagesProcessed}/${run.pagesDiscovered} processed, ` +
        `${run.pagesRelevant} relevant, ${run.pagesErrored} errors`
    );
  }

  for (const runId of Array.from(lastProgressByRunId.keys())) {
    if (!activeRunIds.has(runId)) {
      lastProgressByRunId.delete(runId);
    }
  }
}

async function main(): Promise<void> {
  await ensureAppSetup();

  console.log(`[worker] Entry process started (progress interval=${env.WORKER_PROGRESS_LOG_INTERVAL_MS}ms)`);

  const progressTimer = setInterval(() => {
    void logLiveRunProgressSnapshot().catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[worker] Progress snapshot logging failed: ${message}`);
    });
  }, env.WORKER_PROGRESS_LOG_INTERVAL_MS);

  try {
    await runWorkerLoop();
  } finally {
    clearInterval(progressTimer);
  }
}

main().catch((error) => {
  console.error("Worker crashed", error);
  process.exit(1);
});
