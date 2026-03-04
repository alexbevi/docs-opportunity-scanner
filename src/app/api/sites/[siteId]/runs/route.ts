import { NextRequest } from "next/server";

import { ensureAppSetup } from "@/lib/api/bootstrap";
import { internalError, notFound, ok } from "@/lib/api/response";
import { parseObjectId } from "@/lib/api/validation";
import {
  getScanJobsCollection,
  getScanRunsCollection,
  getSitesCollection
} from "@/lib/db/collections";
import { enqueueScanJob } from "@/lib/worker/queue";

interface Params {
  params: Promise<{ siteId: string }>;
}

export async function GET(_request: NextRequest, context: Params) {
  try {
    await ensureAppSetup();
    const { siteId } = await context.params;
    const objectId = parseObjectId(siteId);
    const limitParam = _request.nextUrl.searchParams.get("limit");
    const limit = limitParam ? Math.max(1, Math.min(500, Number(limitParam))) : 100;

    const runs = await getScanRunsCollection();
    const items = await runs
      .find({
        siteId: objectId
      })
      .sort({ startedAt: -1 })
      .limit(Number.isFinite(limit) ? limit : 100)
      .toArray();

    return ok({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list runs";
    return internalError(message);
  }
}

export async function POST(_request: NextRequest, context: Params) {
  try {
    await ensureAppSetup();
    const { siteId } = await context.params;
    const objectId = parseObjectId(siteId);

    const sites = await getSitesCollection();
    const site = await sites.findOne({ _id: objectId });

    if (!site) {
      return notFound("Site not found");
    }

    const pendingJobs = await getScanJobsCollection();
    const existingPending = await pendingJobs.findOne({
      siteId: objectId,
      status: { $in: ["pending", "running"] }
    });

    if (existingPending) {
      return ok({
        item: existingPending,
        note: "A scan is already pending or running for this site"
      });
    }

    const job = await enqueueScanJob(objectId, "manual");
    return ok({ item: job }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to enqueue run";
    return internalError(message);
  }
}
