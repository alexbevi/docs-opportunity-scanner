import { NextRequest } from "next/server";

import { ensureAppSetup } from "@/lib/api/bootstrap";
import { badRequest, internalError, notFound, ok } from "@/lib/api/response";
import { parseObjectId, updateSiteSchema } from "@/lib/api/validation";
import { getSitesCollection } from "@/lib/db/collections";
import { normalizeBaseUrl, normalizeHost } from "@/lib/utils/url";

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

    if (input.baseUrl !== undefined) {
      const baseUrl = normalizeBaseUrl(input.baseUrl);
      updates.baseUrl = baseUrl;
      updates.normalizedHost = normalizeHost(baseUrl);
    }

    const sites = await getSitesCollection();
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
