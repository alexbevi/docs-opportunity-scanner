import { NextRequest } from "next/server";

import { ensureAppSetup } from "@/lib/api/bootstrap";
import { badRequest, internalError, notFound, ok } from "@/lib/api/response";
import { parseObjectId } from "@/lib/api/validation";
import { getPageSnapshotsCollection } from "@/lib/db/collections";

interface Params {
  params: Promise<{ siteId: string; snapshotId: string }>;
}

export async function PATCH(request: NextRequest, context: Params) {
  try {
    await ensureAppSetup();
    const { siteId, snapshotId } = await context.params;
    const siteObjectId = parseObjectId(siteId);
    const snapshotObjectId = parseObjectId(snapshotId);

    const body = (await request.json().catch(() => null)) as { excluded?: unknown } | null;
    if (!body || typeof body.excluded !== "boolean") {
      return badRequest("excluded must be a boolean");
    }

    const snapshots = await getPageSnapshotsCollection();
    const updatedSnapshot = await snapshots.findOneAndUpdate(
      {
        _id: snapshotObjectId,
        siteId: siteObjectId
      },
      {
        $set: {
          excluded: body.excluded,
          excludedAt: body.excluded ? new Date() : null
        }
      },
      {
        returnDocument: "after"
      }
    );

    if (!updatedSnapshot) {
      return notFound("Snapshot not found");
    }

    return ok({
      item: updatedSnapshot
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update snapshot";
    return internalError(message);
  }
}
