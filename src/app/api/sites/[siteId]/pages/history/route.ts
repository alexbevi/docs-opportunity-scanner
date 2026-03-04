import { NextRequest } from "next/server";

import { ensureAppSetup } from "@/lib/api/bootstrap";
import { badRequest, internalError, ok } from "@/lib/api/response";
import { parseObjectId } from "@/lib/api/validation";
import { getPageSnapshotsCollection } from "@/lib/db/collections";
import { hashString } from "@/lib/utils/hash";
import { normalizeUrl } from "@/lib/utils/url";

interface Params {
  params: Promise<{ siteId: string }>;
}

export async function GET(request: NextRequest, context: Params) {
  try {
    await ensureAppSetup();
    const { siteId } = await context.params;
    const siteObjectId = parseObjectId(siteId);

    const url = request.nextUrl.searchParams.get("url");
    if (!url) {
      return badRequest("url is required");
    }

    const normalizedUrl = normalizeUrl(url);
    const urlHash = hashString(normalizedUrl);

    const snapshots = await getPageSnapshotsCollection();
    const items = await snapshots
      .find({
        siteId: siteObjectId,
        urlHash
      })
      .sort({ fetchedAt: -1 })
      .limit(100)
      .toArray();

    return ok({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch page history";
    return internalError(message);
  }
}
