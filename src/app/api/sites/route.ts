import { NextRequest } from "next/server";

import {
  DEFAULT_MAX_PAGES,
  DEFAULT_MAX_RUN_MINUTES
} from "@/lib/constants";
import {
  getAlertsCollection,
  getScanRunsCollection,
  getSitesCollection
} from "@/lib/db/collections";
import { ensureAppSetup } from "@/lib/api/bootstrap";
import { badRequest, internalError, ok } from "@/lib/api/response";
import { createSiteSchema } from "@/lib/api/validation";
import { normalizeBaseUrl, normalizeSiteRoot } from "@/lib/utils/url";

export async function GET() {
  try {
    await ensureAppSetup();
    const [sites, runs, alerts] = await Promise.all([
      getSitesCollection(),
      getScanRunsCollection(),
      getAlertsCollection()
    ]);

    const siteDocs = (await sites.find({}).toArray()).sort((left, right) =>
      left.name.localeCompare(right.name, undefined, { sensitivity: "base" })
    );

    const items = await Promise.all(
      siteDocs.map(async (site) => {
        const [latestRun, openAlertCount] = await Promise.all([
          runs.findOne(
            {
              siteId: site._id
            },
            {
              sort: {
                startedAt: -1
              }
            }
          ),
          alerts.countDocuments({
            siteId: site._id,
            status: "open"
          })
        ]);

        return {
          ...site,
          latestRun,
          openAlertCount
        };
      })
    );

    return ok({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list sites";
    return internalError(message);
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureAppSetup();
    const payload = await request.json();
    const parsed = createSiteSchema.safeParse(payload);

    if (!parsed.success) {
      return badRequest(parsed.error.issues.map((issue) => issue.message).join(", "));
    }

    const input = parsed.data;
    const baseUrl = normalizeBaseUrl(input.baseUrl);
    const normalizedRoot = normalizeSiteRoot(baseUrl);

    const sites = await getSitesCollection();
    const existing = await sites.findOne({ normalizedRoot });
    if (existing) {
      return badRequest("A site with this base URL root already exists");
    }

    const now = new Date();
    const siteDoc = {
      name: input.name,
      baseUrl,
      normalizedRoot,
      status: "active" as const,
      scheduleCron: input.scheduleCron ?? null,
      maxPages: input.maxPages ?? DEFAULT_MAX_PAGES,
      maxRunMinutes: input.maxRunMinutes ?? DEFAULT_MAX_RUN_MINUTES,
      languageScope: input.languageScope,
      createdAt: now,
      updatedAt: now,
      lastRunAt: null
    };

    const result = await sites.insertOne(siteDoc);

    return ok(
      {
        item: {
          ...siteDoc,
          _id: result.insertedId
        }
      },
      201
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create site";
    return internalError(message);
  }
}
