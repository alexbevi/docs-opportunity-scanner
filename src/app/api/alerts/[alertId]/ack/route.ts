import { NextRequest } from "next/server";

import { ensureAppSetup } from "@/lib/api/bootstrap";
import { internalError, notFound, ok } from "@/lib/api/response";
import { parseObjectId } from "@/lib/api/validation";
import { getAlertsCollection } from "@/lib/db/collections";

interface Params {
  params: Promise<{ alertId: string }>;
}

export async function POST(_request: NextRequest, context: Params) {
  try {
    await ensureAppSetup();
    const { alertId } = await context.params;
    const objectId = parseObjectId(alertId);

    const alerts = await getAlertsCollection();
    const result = await alerts.findOneAndUpdate(
      {
        _id: objectId
      },
      {
        $set: {
          status: "acknowledged",
          acknowledgedAt: new Date()
        }
      },
      {
        returnDocument: "after"
      }
    );

    if (!result) {
      return notFound("Alert not found");
    }

    return ok({ item: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to acknowledge alert";
    return internalError(message);
  }
}
