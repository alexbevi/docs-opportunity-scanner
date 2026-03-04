import { NextRequest } from "next/server";

import { ensureAppSetup } from "@/lib/api/bootstrap";
import { internalError, ok } from "@/lib/api/response";
import { parseObjectId } from "@/lib/api/validation";
import { getAlertsCollection } from "@/lib/db/collections";

export async function GET(request: NextRequest) {
  try {
    await ensureAppSetup();

    const siteId = request.nextUrl.searchParams.get("siteId");
    const status = request.nextUrl.searchParams.get("status");

    const query: Record<string, unknown> = {};

    if (siteId) {
      query.siteId = parseObjectId(siteId);
    }

    if (status) {
      query.status = status;
    }

    const alerts = await getAlertsCollection();
    const items = await alerts
      .find(query)
      .sort({ createdAt: -1 })
      .limit(500)
      .toArray();

    return ok({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list alerts";
    return internalError(message);
  }
}
