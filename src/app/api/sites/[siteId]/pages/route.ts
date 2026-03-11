import { NextRequest } from "next/server";
import { ObjectId } from "mongodb";

import { DEFAULT_COMPETITOR_IDS, PRIMARY_TECH_ID } from "@/lib/constants";
import { ensureAppSetup } from "@/lib/api/bootstrap";
import { internalError, notFound, ok } from "@/lib/api/response";
import { parseObjectId } from "@/lib/api/validation";
import {
  getPageSnapshotsCollection,
  getScanRunsCollection
} from "@/lib/db/collections";
import { applyExcludedSnapshotFilter } from "@/lib/snapshots/excluded-filter";

interface Params {
  params: Promise<{ siteId: string }>;
}

function competitorTotal(mentionCounts: Record<string, number>): number {
  return DEFAULT_COMPETITOR_IDS.reduce((sum, techId) => sum + (mentionCounts[techId] ?? 0), 0);
}

export async function GET(request: NextRequest, context: Params) {
  try {
    await ensureAppSetup();
    const { siteId } = await context.params;
    const siteObjectId = parseObjectId(siteId);

    const classification = request.nextUrl.searchParams.get("classification");
    const tech = request.nextUrl.searchParams.get("tech");
    const changed = request.nextUrl.searchParams.get("changed");
    const excluded = request.nextUrl.searchParams.get("excluded");
    const runIdParam = request.nextUrl.searchParams.get("runId");

    const runs = await getScanRunsCollection();
    const runObjectId: ObjectId | null = runIdParam ? parseObjectId(runIdParam) : null;

    const selectedRun =
      runObjectId !== null
        ? await runs.findOne({ _id: runObjectId, siteId: siteObjectId })
        : await runs.findOne(
            {
              siteId: siteObjectId,
              status: "succeeded"
            },
            {
              sort: {
                startedAt: -1
              }
            }
          );

    if (!selectedRun || !selectedRun._id) {
      return notFound("No runs found for site");
    }

    const snapshots = await getPageSnapshotsCollection();
    const query: Record<string, unknown> = {
      siteId: siteObjectId,
      runId: selectedRun._id
    };

    if (classification) {
      query.classification = classification;
    }

    if (changed === "true") {
      query["diff.changed"] = true;
    }

    if (tech) {
      query[`mentionCounts.${tech}`] = { $gt: 0 };
    }

    applyExcludedSnapshotFilter(query, excluded);

    const items = await snapshots
      .find(query)
      .sort({ [`mentionCounts.${PRIMARY_TECH_ID}`]: -1, canonicalUrl: 1 })
      .toArray();

    const responseItems = items.map((item) => ({
      _id: item._id,
      runId: item.runId,
      canonicalUrl: item.canonicalUrl,
      title: item.title,
      classification: item.classification,
      competitorOnly: item.competitorOnly,
      excluded: item.excluded === true,
      excludedAt: item.excludedAt ?? null,
      mongoMentions: item.mentionCounts[PRIMARY_TECH_ID] ?? 0,
      competitorMentions: competitorTotal(item.mentionCounts),
      mentionCounts: item.mentionCounts,
      changed: item.diff.changed,
      excerpts: item.excerpts,
      fetchedAt: item.fetchedAt
    }));

    return ok({
      run: selectedRun,
      items: responseItems
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch pages";
    return internalError(message);
  }
}
