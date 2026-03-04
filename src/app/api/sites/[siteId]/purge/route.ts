import { NextRequest } from "next/server";

import { ensureAppSetup } from "@/lib/api/bootstrap";
import { badRequest, internalError, notFound, ok } from "@/lib/api/response";
import { parseObjectId } from "@/lib/api/validation";
import {
  getAlertsCollection,
  getDailyMetricsCollection,
  getPageSnapshotsCollection,
  getRulesetsCollection,
  getScanJobsCollection,
  getScanRunsCollection,
  getSitesCollection
} from "@/lib/db/collections";

interface Params {
  params: Promise<{ siteId: string }>;
}

export async function POST(_request: NextRequest, context: Params) {
  try {
    await ensureAppSetup();
    const { siteId } = await context.params;
    const siteObjectId = parseObjectId(siteId);

    const [sites, jobs, runs, snapshots, alerts, dailyMetrics, rulesets] = await Promise.all([
      getSitesCollection(),
      getScanJobsCollection(),
      getScanRunsCollection(),
      getPageSnapshotsCollection(),
      getAlertsCollection(),
      getDailyMetricsCollection(),
      getRulesetsCollection()
    ]);

    const existingSite = await sites.findOne({ _id: siteObjectId });
    if (!existingSite) {
      return notFound("Site not found");
    }

    const hasActiveScan =
      (await jobs.countDocuments({ siteId: siteObjectId, status: { $in: ["pending", "running"] } })) > 0 ||
      (await runs.countDocuments({ siteId: siteObjectId, status: "running" })) > 0;

    if (hasActiveScan) {
      return badRequest("Cannot purge while a scan is pending or running for this site");
    }

    const [jobsDeleted, runsDeleted, snapshotsDeleted, alertsDeleted, dailyDeleted, rulesetsDeleted, siteDeleted] =
      await Promise.all([
        jobs.deleteMany({ siteId: siteObjectId }),
        runs.deleteMany({ siteId: siteObjectId }),
        snapshots.deleteMany({ siteId: siteObjectId }),
        alerts.deleteMany({ siteId: siteObjectId }),
        dailyMetrics.deleteMany({ siteId: siteObjectId }),
        rulesets.deleteMany({ scope: "site", siteId: siteObjectId }),
        sites.deleteOne({ _id: siteObjectId })
      ]);

    return ok({
      deleted: {
        site: siteDeleted.deletedCount,
        jobs: jobsDeleted.deletedCount,
        runs: runsDeleted.deletedCount,
        snapshots: snapshotsDeleted.deletedCount,
        alerts: alertsDeleted.deletedCount,
        dailyMetrics: dailyDeleted.deletedCount,
        siteRulesets: rulesetsDeleted.deletedCount
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to purge site";
    return internalError(message);
  }
}
