import { NextRequest } from "next/server";

import { ensureAppSetup } from "@/lib/api/bootstrap";
import { badRequest, internalError, notFound, ok } from "@/lib/api/response";
import { parseObjectId, updateSiteSchema } from "@/lib/api/validation";
import {
  getAlertsCollection,
  getDailyMetricsCollection,
  getPageSnapshotsCollection,
  getRulesetsCollection,
  getScanJobsCollection,
  getScanRunsCollection,
  getSitesCollection
} from "@/lib/db/collections";
import { normalizeBaseUrl, normalizeSiteRoot } from "@/lib/utils/url";

interface Params {
  params: Promise<{ siteId: string }>;
}

export async function PATCH(request: NextRequest, context: Params) {
  try {
    await ensureAppSetup();
    const { siteId } = await context.params;
    const objectId = parseObjectId(siteId);

    const payload = await request.json();
    const parsed = updateSiteSchema.safeParse(payload);

    if (!parsed.success) {
      return badRequest(parsed.error.issues.map((issue) => issue.message).join(", "));
    }

    const input = parsed.data;

    const updates: Record<string, unknown> = {
      updatedAt: new Date()
    };

    if (input.name !== undefined) updates.name = input.name;
    if (input.robotsPolicy !== undefined) updates.robotsPolicy = input.robotsPolicy;
    if (input.scheduleCron !== undefined) updates.scheduleCron = input.scheduleCron;
    if (input.maxPages !== undefined) updates.maxPages = input.maxPages;
    if (input.maxRunMinutes !== undefined) updates.maxRunMinutes = input.maxRunMinutes;
    if (input.languageScope !== undefined) updates.languageScope = input.languageScope;
    if (input.status !== undefined) updates.status = input.status;

    const sites = await getSitesCollection();
    if (input.baseUrl !== undefined) {
      const baseUrl = normalizeBaseUrl(input.baseUrl);
      const normalizedRoot = normalizeSiteRoot(baseUrl);

      const conflicting = await sites.findOne({
        _id: { $ne: objectId },
        normalizedRoot
      });
      if (conflicting) {
        return badRequest("A site with this base URL root already exists");
      }

      updates.baseUrl = baseUrl;
      updates.normalizedRoot = normalizedRoot;
    }

    const result = await sites.findOneAndUpdate(
      { _id: objectId },
      {
        $set: updates
      },
      {
        returnDocument: "after"
      }
    );

    if (!result) {
      return notFound("Site not found");
    }

    return ok({ item: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update site";
    return internalError(message);
  }
}

export async function DELETE(_request: NextRequest, context: Params) {
  try {
    await ensureAppSetup();
    const { siteId } = await context.params;
    const objectId = parseObjectId(siteId);

    const [sites, jobs, runs, snapshots, alerts, dailyMetrics, rulesets] = await Promise.all([
      getSitesCollection(),
      getScanJobsCollection(),
      getScanRunsCollection(),
      getPageSnapshotsCollection(),
      getAlertsCollection(),
      getDailyMetricsCollection(),
      getRulesetsCollection()
    ]);

    const existingSite = await sites.findOne({ _id: objectId });
    if (!existingSite) {
      return notFound("Site not found");
    }

    const hasActiveScan =
      (await jobs.countDocuments({ siteId: objectId, status: { $in: ["pending", "running"] } })) > 0 ||
      (await runs.countDocuments({ siteId: objectId, status: "running" })) > 0;

    if (hasActiveScan) {
      return badRequest("Cannot delete site while a scan is pending or running");
    }

    const [jobsDeleted, runsDeleted, snapshotsDeleted, alertsDeleted, dailyDeleted, siteRulesetsDeleted] = await Promise.all([
      jobs.deleteMany({ siteId: objectId }),
      runs.deleteMany({ siteId: objectId }),
      snapshots.deleteMany({ siteId: objectId }),
      alerts.deleteMany({ siteId: objectId }),
      dailyMetrics.deleteMany({ siteId: objectId }),
      rulesets.deleteMany({ scope: "site", siteId: objectId })
    ]);

    const siteDeleted = await sites.deleteOne({ _id: objectId });
    if (siteDeleted.deletedCount === 0) {
      return notFound("Site not found");
    }

    return ok({
      deleted: {
        sites: siteDeleted.deletedCount,
        jobs: jobsDeleted.deletedCount,
        runs: runsDeleted.deletedCount,
        snapshots: snapshotsDeleted.deletedCount,
        alerts: alertsDeleted.deletedCount,
        dailyMetrics: dailyDeleted.deletedCount,
        siteRulesets: siteRulesetsDeleted.deletedCount
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete site";
    return internalError(message);
  }
}
