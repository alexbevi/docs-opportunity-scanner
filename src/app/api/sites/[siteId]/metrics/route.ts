import { NextRequest } from "next/server";

import { ensureAppSetup } from "@/lib/api/bootstrap";
import { internalError, ok } from "@/lib/api/response";
import { parseObjectId } from "@/lib/api/validation";
import {
  getDailyMetricsCollection,
  getScanRunsCollection
} from "@/lib/db/collections";

interface Params {
  params: Promise<{ siteId: string }>;
}

export async function GET(request: NextRequest, context: Params) {
  try {
    await ensureAppSetup();
    const { siteId } = await context.params;
    const siteObjectId = parseObjectId(siteId);
    const granularity = request.nextUrl.searchParams.get("granularity") ?? "run";

    if (granularity === "day") {
      const dailyMetrics = await getDailyMetricsCollection();
      const items = await dailyMetrics
        .find({ siteId: siteObjectId })
        .sort({ date: 1 })
        .toArray();

      return ok({ granularity: "day", items });
    }

    const runs = await getScanRunsCollection();
    const items = await runs
      .find({ siteId: siteObjectId, status: "succeeded" })
      .sort({ startedAt: 1 })
      .toArray();

    return ok({ granularity: "run", items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch metrics";
    return internalError(message);
  }
}
