import type { Filter } from "mongodb";

import {
  getAlertsCollection,
  getDailyMetricsCollection,
  getPageSnapshotsCollection,
  getRulesetsCollection,
  getScanJobsCollection,
  getScanRunsCollection,
  getSitesCollection
} from "@/lib/db/collections";
import type { Site } from "@/types/domain";
import { normalizeSiteRoot } from "@/lib/utils/url";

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

  const missingNormalizedRootFilter = {
    $or: [
      { normalizedRoot: { $exists: false } },
      { normalizedRoot: null },
      { normalizedRoot: "" }
    ]
  } as Filter<Site>;

  const sitesNeedingRoot = await sites
    .find(missingNormalizedRootFilter, {
      projection: {
        _id: 1,
        baseUrl: 1
      }
    })
    .toArray();

  for (const site of sitesNeedingRoot) {
    if (!site._id || typeof site.baseUrl !== "string" || site.baseUrl.length === 0) {
      continue;
    }

    await sites.updateOne(
      { _id: site._id },
      {
        $set: {
          normalizedRoot: normalizeSiteRoot(site.baseUrl)
        }
      }
    );
  }

  try {
    await sites.dropIndex("normalizedHost_1");
  } catch {
    // Index may not exist in fresh environments.
  }

  await Promise.all([
    sites.createIndex({ normalizedRoot: 1 }, { unique: true }),
    sites.createIndex({ status: 1 }),
    rulesets.createIndex({ scope: 1, siteId: 1, isActive: 1 }),
    jobs.createIndex({ status: 1, scheduledAt: 1 }),
    jobs.createIndex({ status: 1, updatedAt: 1 }),
    jobs.createIndex({ siteId: 1, createdAt: -1 }),
    runs.createIndex({ siteId: 1, startedAt: -1 }),
    runs.createIndex({ jobId: 1 }, { unique: true }),
    snapshots.createIndex({ siteId: 1, runId: 1 }),
    snapshots.createIndex({ siteId: 1, runId: 1, excluded: 1, fetchedAt: -1 }),
    snapshots.createIndex({ siteId: 1, urlHash: 1, fetchedAt: -1 }),
    snapshots.createIndex({ siteId: 1, classification: 1, fetchedAt: -1 }),
    alerts.createIndex({ siteId: 1, status: 1, createdAt: -1 }),
    daily.createIndex({ siteId: 1, date: 1 }, { unique: true })
  ]);

  initialized = true;
}
