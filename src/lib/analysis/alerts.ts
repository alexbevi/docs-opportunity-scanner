import { ObjectId } from "mongodb";

import { ALERT_THRESHOLDS, DEFAULT_COMPETITOR_IDS } from "@/lib/constants";
import type { Alert, MentionCounts, RunSummaryMetrics, ScanRun } from "@/types/domain";

export interface AlertGenerationInput {
  siteId: ObjectId;
  runId: ObjectId;
  currentSummary: RunSummaryMetrics;
  previousRuns: ScanRun[];
  currentPathPrefixes: string[];
  previousPathPrefixes: string[];
  currentTotalPages: number;
}

function avg(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function countPrefixShift(currentPrefixes: string[], previousPrefixes: string[]): number {
  const currentSet = new Set(currentPrefixes);
  const previousSet = new Set(previousPrefixes);
  const union = new Set([...currentSet, ...previousSet]);
  const intersection = new Set([...currentSet].filter((value) => previousSet.has(value)));

  if (union.size === 0) {
    return 0;
  }

  return (union.size - intersection.size) / union.size;
}

function toCompetitorDiff(previous: MentionCounts, current: MentionCounts): string[] {
  const lines: string[] = [];
  for (const competitorId of DEFAULT_COMPETITOR_IDS) {
    const before = previous[competitorId] ?? 0;
    const after = current[competitorId] ?? 0;
    lines.push(`${competitorId}: ${before} -> ${after}`);
  }
  return lines;
}

export function generateAlerts(input: AlertGenerationInput): Alert[] {
  const now = new Date();
  const alerts: Alert[] = [];

  const latestPreviousRun = input.previousRuns[0] ?? null;
  const previousSummary = latestPreviousRun?.summaryMetrics;

  if (previousSummary) {
    const newCompetitors = DEFAULT_COMPETITOR_IDS.filter((competitorId) => {
      const previous = previousSummary.competitorMentionsByTech[competitorId] ?? 0;
      const current = input.currentSummary.competitorMentionsByTech[competitorId] ?? 0;
      return previous === 0 && current > 0;
    });

    if (newCompetitors.length > 0) {
      alerts.push({
        siteId: input.siteId,
        runId: input.runId,
        type: "new_competitor",
        severity: "high",
        title: "New competitor technologies detected",
        details: `New competitor mentions found: ${newCompetitors.join(", ")}. ${toCompetitorDiff(
          previousSummary.competitorMentionsByTech,
          input.currentSummary.competitorMentionsByTech
        ).join(" | ")}`,
        pageUrls: [],
        status: "open",
        createdAt: now
      });
    }
  }

  const trailingRuns = input.previousRuns.slice(0, 3);
  if (trailingRuns.length > 0) {
    const baselineMongoAverage = avg(trailingRuns.map((run) => run.summaryMetrics.mongoMentions));
    if (baselineMongoAverage > 0) {
      const dropPct = ((baselineMongoAverage - input.currentSummary.mongoMentions) / baselineMongoAverage) * 100;
      if (dropPct >= ALERT_THRESHOLDS.mongoDropPercentage) {
        alerts.push({
          siteId: input.siteId,
          runId: input.runId,
          type: "mongo_drop",
          severity: "high",
          title: "MongoDB mention coverage dropped",
          details: `MongoDB mentions dropped ${dropPct.toFixed(1)}% vs trailing 3-run baseline (${baselineMongoAverage.toFixed(
            1
          )} -> ${input.currentSummary.mongoMentions}).`,
          pageUrls: [],
          status: "open",
          createdAt: now
        });
      }
    }
  }

  if (latestPreviousRun) {
    const previousPages = latestPreviousRun.pagesDiscovered;
    const currentPages = input.currentTotalPages;
    const pageShift =
      previousPages > 0
        ? Math.abs(currentPages - previousPages) / previousPages
        : currentPages > 0
          ? 1
          : 0;
    const prefixShift = countPrefixShift(input.currentPathPrefixes, input.previousPathPrefixes);

    if (
      pageShift * 100 >= ALERT_THRESHOLDS.structureShiftPercentage ||
      prefixShift * 100 >= ALERT_THRESHOLDS.structureShiftPercentage
    ) {
      alerts.push({
        siteId: input.siteId,
        runId: input.runId,
        type: "structure_shift",
        severity: "medium",
        title: "Documentation structure shift detected",
        details: `Page count shift ${(pageShift * 100).toFixed(1)}%, path-prefix shift ${(prefixShift * 100).toFixed(
          1
        )}% compared with previous run.`,
        pageUrls: [],
        status: "open",
        createdAt: now
      });
    }
  }

  return alerts;
}
