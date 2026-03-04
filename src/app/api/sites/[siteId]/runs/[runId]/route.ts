import { NextRequest } from "next/server";

import { ensureAppSetup } from "@/lib/api/bootstrap";
import { internalError, notFound, ok } from "@/lib/api/response";
import { parseObjectId } from "@/lib/api/validation";
import {
  getAlertsCollection,
  getPageSnapshotsCollection,
  getScanRunsCollection
} from "@/lib/db/collections";

interface Params {
  params: Promise<{ siteId: string; runId: string }>;
}

export async function GET(_request: NextRequest, context: Params) {
  try {
    await ensureAppSetup();
    const { siteId, runId } = await context.params;
    const siteObjectId = parseObjectId(siteId);
    const runObjectId = parseObjectId(runId);

    const runs = await getScanRunsCollection();
    const run = await runs.findOne({
      _id: runObjectId,
      siteId: siteObjectId
    });

    if (!run) {
      return notFound("Run not found");
    }

    const [alerts, topPages] = await Promise.all([
      (await getAlertsCollection())
        .find({ siteId: siteObjectId, runId: runObjectId })
        .sort({ createdAt: -1 })
        .toArray(),
      (await getPageSnapshotsCollection())
        .find({ siteId: siteObjectId, runId: runObjectId })
        .sort({ "mentionCounts.mongodb": -1 })
        .limit(20)
        .toArray()
    ]);

    return ok({
      item: run,
      alerts,
      topPages
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch run details";
    return internalError(message);
  }
}
