import cron, { ScheduledTask } from "node-cron";

import { ensureIndexes } from "@/lib/db/indexes";
import { getSitesCollection } from "@/lib/db/collections";
import { env } from "@/lib/env";
import { enqueueScanJob } from "@/lib/worker/queue";

const tasksBySiteId = new Map<string, { cronExpr: string; task: ScheduledTask }>();

async function syncScheduleTasks(): Promise<void> {
  const sites = await getSitesCollection();
  const scheduledSites = await sites
    .find({
      status: "active",
      scheduleCron: { $type: "string", $ne: "" }
    })
    .toArray();

  const desiredSiteIds = new Set<string>();

  for (const site of scheduledSites) {
    if (!site._id || !site.scheduleCron || !cron.validate(site.scheduleCron)) {
      continue;
    }

    const siteId = site._id.toHexString();
    desiredSiteIds.add(siteId);

    const existingTask = tasksBySiteId.get(siteId);
    if (existingTask && existingTask.cronExpr === site.scheduleCron) {
      continue;
    }

    if (existingTask) {
      existingTask.task.stop();
      existingTask.task.destroy();
      tasksBySiteId.delete(siteId);
    }

    const task = cron.schedule(site.scheduleCron, async () => {
      if (!site._id) {
        return;
      }
      await enqueueScanJob(site._id, "scheduled");
    });

    tasksBySiteId.set(siteId, { cronExpr: site.scheduleCron, task });
  }

  for (const [siteId, taskState] of tasksBySiteId.entries()) {
    if (!desiredSiteIds.has(siteId)) {
      taskState.task.stop();
      taskState.task.destroy();
      tasksBySiteId.delete(siteId);
    }
  }
}

async function main(): Promise<void> {
  await ensureIndexes();

  if (env.SCHEDULER_ENABLED !== "true") {
    console.log("Scheduler disabled via SCHEDULER_ENABLED=false");
    return;
  }

  await syncScheduleTasks();

  cron.schedule("*/5 * * * *", async () => {
    try {
      await syncScheduleTasks();
    } catch (error) {
      console.error("Failed to sync schedules", error);
    }
  });

  console.log("Scheduler started");
}

main().catch((error) => {
  console.error("Scheduler failed to start", error);
  process.exit(1);
});
