import {
  getAlertsCollection,
  getDailyMetricsCollection,
  getPageSnapshotsCollection,
  getRulesetsCollection,
  getScanJobsCollection,
  getScanRunsCollection,
  getSitesCollection
} from "@/lib/db/collections";

let initialized = false;

export async function ensureIndexes(): Promise<void> {
  if (initialized) {
    return;
  }

  const [sites, rulesets, jobs, runs, snapshots, alerts, daily] = await Promise.all([
    getSitesCollection(),
    getRulesetsCollection(),
    getScanJobsCollection(),
    getScanRunsCollection(),
    getPageSnapshotsCollection(),
    getAlertsCollection(),
    getDailyMetricsCollection()
  ]);

  await Promise.all([
    sites.createIndex({ normalizedHost: 1 }, { unique: true }),
    sites.createIndex({ status: 1 }),
    rulesets.createIndex({ scope: 1, siteId: 1, isActive: 1 }),
    jobs.createIndex({ status: 1, scheduledAt: 1 }),
    jobs.createIndex({ status: 1, updatedAt: 1 }),
    jobs.createIndex({ siteId: 1, createdAt: -1 }),
    runs.createIndex({ siteId: 1, startedAt: -1 }),
    runs.createIndex({ jobId: 1 }, { unique: true }),
    snapshots.createIndex({ siteId: 1, runId: 1 }),
    snapshots.createIndex({ siteId: 1, urlHash: 1, fetchedAt: -1 }),
    snapshots.createIndex({ siteId: 1, classification: 1, fetchedAt: -1 }),
    alerts.createIndex({ siteId: 1, status: 1, createdAt: -1 }),
    daily.createIndex({ siteId: 1, date: 1 }, { unique: true })
  ]);

  initialized = true;
}
