import { ObjectId } from "mongodb";

import { generateAlerts } from "@/lib/analysis/alerts";
import { classifyPage } from "@/lib/analysis/classification";
import { computeSnapshotDiff } from "@/lib/analysis/diff";
import { analyzeMentions, evaluateTermInText } from "@/lib/analysis/mentions";
import { createEmptyRunSummary, summarizeRunFromPages } from "@/lib/analysis/metrics";
import { DEFAULT_COMPETITOR_IDS, DEFAULT_TECHS, PRIMARY_TECH_ID } from "@/lib/constants";
import {
  discoverDocsUrls,
  type DiscoveryProgress,
  type DiscoveryProgressStage
} from "@/lib/crawler/discovery";
import { fetchPageWithRetries } from "@/lib/crawler/fetcher";
import { htmlToMarkdown, normalizeLanguage } from "@/lib/crawler/markdown";
import {
  getAlertsCollection,
  getDailyMetricsCollection,
  getPageSnapshotsCollection,
  getScanJobsCollection,
  getRulesetsCollection,
  getScanRunsCollection,
  getSitesCollection
} from "@/lib/db/collections";
import { ensureGlobalRuleset } from "@/lib/rules/defaults";
import { evaluateRuleExpression } from "@/lib/rules/evaluator";
import { parseRuleExpression } from "@/lib/rules/parser";
import { hashString } from "@/lib/utils/hash";
import { toUtcDateKey } from "@/lib/utils/date";
import { getPathPrefix, normalizeUrl } from "@/lib/utils/url";
import { ScanCancelledError, isScanCancelledError } from "@/lib/worker/cancellation";
import type { MentionCounts, RuleExpressionConfig, ScanJob, ScanRun } from "@/types/domain";

interface ScanJobProgress {
  jobId: string;
  runId: string;
  siteId: string;
  phase: "discovery" | "processing";
  pagesDiscovered: number;
  pagesFetched: number;
  pagesProcessed: number;
  pagesRelevant: number;
  pagesChanged: number;
  pagesErrored: number;
  currentUrl?: string;
  discoveryStage?: DiscoveryProgressStage;
  discoveryVisitedSitemaps?: number;
  discoveryQueuedSitemaps?: number;
  discoveryVisitedPages?: number;
  discoveryQueuedPages?: number;
  discoverySitemapCount?: number;
  discoveryCrawlCount?: number;
}

interface ProcessScanJobOptions {
  onProgress?: (progress: ScanJobProgress) => Promise<void> | void;
}

function createZeroMentionCounts(): MentionCounts {
  const counts: MentionCounts = {};
  for (const tech of DEFAULT_TECHS) {
    counts[tech.id] = 0;
  }
  return counts;
}

function getCompetitorMentionTotal(mentionCounts: MentionCounts): number {
  return DEFAULT_COMPETITOR_IDS.reduce((sum, techId) => sum + (mentionCounts[techId] ?? 0), 0);
}

function computeRuleMatches(
  markdown: string,
  mentionCounts: MentionCounts,
  rules: Array<RuleExpressionConfig & { ast: ReturnType<typeof parseRuleExpression> }>
): string[] {
  const matches: string[] = [];

  for (const rule of rules) {
    const matched = evaluateRuleExpression(rule.ast, {
      hasTerm: (term) => {
        const normalized = term.trim().toLowerCase();
        if (!normalized) {
          return false;
        }

        if (normalized in mentionCounts) {
          return (mentionCounts[normalized] ?? 0) > 0;
        }

        return evaluateTermInText(markdown, normalized);
      }
    });

    if (matched) {
      matches.push(rule.id);
    }
  }

  return matches;
}

async function incrementDailyMetrics(
  siteId: ObjectId,
  runDate: Date,
  summary: ScanRun["summaryMetrics"]
): Promise<void> {
  const collection = await getDailyMetricsCollection();
  const date = toUtcDateKey(runDate);

  const competitorInc: Record<string, number> = {};
  for (const [competitorId, value] of Object.entries(summary.competitorMentionsByTech)) {
    competitorInc[`competitorMentionsByTech.${competitorId}`] = value;
  }

  await collection.updateOne(
    {
      siteId,
      date
    },
    {
      $setOnInsert: {
        siteId,
        date
      },
      $inc: {
        runCount: 1,
        totalPages: summary.totalPages,
        totalRelevantPages: summary.totalRelevantPages,
        mongoMentions: summary.mongoMentions,
        "classCounts.exclusive": summary.pagesExclusive,
        "classCounts.comparative": summary.pagesComparative,
        "classCounts.absent": summary.pagesAbsent,
        "classCounts.competitorOnly": summary.pagesCompetitorOnly,
        competitiveGapPages: summary.pagesCompetitorOnly,
        ...competitorInc
      },
      $set: {
        coverageRate: summary.coverageRate
      }
    },
    { upsert: true }
  );
}

export async function processScanJob(job: ScanJob, options: ProcessScanJobOptions = {}): Promise<ScanRun> {
  if (!job._id) {
    throw new Error("Job id is required");
  }

  const sites = await getSitesCollection();
  const jobs = await getScanJobsCollection();
  const runs = await getScanRunsCollection();
  const snapshots = await getPageSnapshotsCollection();
  const alertsCollection = await getAlertsCollection();
  const rulesets = await getRulesetsCollection();

  const site = await sites.findOne({ _id: job.siteId });
  if (!site) {
    throw new Error(`Site not found for job ${job._id.toHexString()}`);
  }

  const now = new Date();
  const newRun: ScanRun = {
    siteId: site._id as ObjectId,
    jobId: job._id,
    startedAt: now,
    finishedAt: null,
    status: "running",
    pagesDiscovered: 0,
    pagesFetched: 0,
    pagesProcessed: 0,
    pagesRelevant: 0,
    pagesChanged: 0,
    pagesErrored: 0,
    pathPrefixes: [],
    summaryMetrics: createEmptyRunSummary()
  };

  const runInsert = await runs.insertOne(newRun);
  const runId = runInsert.insertedId;
  const jobId = job._id.toHexString();
  const siteId = (site._id as ObjectId).toHexString();

  try {
    const ensureNotCancelled = async () => {
      const latestJob = await jobs.findOne(
        { _id: job._id },
        {
          projection: {
            status: 1,
            cancelRequestedAt: 1
          }
        }
      );

      if (!latestJob || latestJob.status === "cancelled" || latestJob.cancelRequestedAt) {
        throw new ScanCancelledError(`Scan cancelled for job ${job._id!.toHexString()}`);
      }
    };

    await ensureNotCancelled();
    let lastDiscoveryCancellationCheckAt = Date.now();

    const ensureNotCancelledDuringDiscovery = async () => {
      const nowMs = Date.now();
      if (nowMs - lastDiscoveryCancellationCheckAt < 1000) {
        return;
      }
      await ensureNotCancelled();
      lastDiscoveryCancellationCheckAt = nowMs;
    };

    const siteRuleset =
      (await rulesets.findOne({ scope: "site", siteId: site._id as ObjectId, isActive: true })) ??
      (await ensureGlobalRuleset());

    const compiledRules = siteRuleset.expressionRules
      .map((rule) => {
        try {
          return {
            ...rule,
            ast: parseRuleExpression(rule.expression)
          };
        } catch {
          return null;
        }
      })
      .filter((rule): rule is RuleExpressionConfig & { ast: ReturnType<typeof parseRuleExpression> } => rule !== null);

    let lastPersistedDiscoveryCount = -1;
    let lastPersistedDiscoveryAt = 0;
    let latestDiscoveredCount = 0;

    const emitDiscoveryProgress = async (discoveryProgress: DiscoveryProgress) => {
      latestDiscoveredCount = Math.max(latestDiscoveredCount, discoveryProgress.discoveredCount);
      const nowMs = Date.now();
      const shouldPersistDiscovery =
        latestDiscoveredCount !== lastPersistedDiscoveryCount &&
        (discoveryProgress.stage === "complete" || nowMs - lastPersistedDiscoveryAt >= 1000);

      if (shouldPersistDiscovery) {
        await runs.updateOne(
          { _id: runId },
          {
            $set: {
              pagesDiscovered: latestDiscoveredCount
            }
          }
        );
        lastPersistedDiscoveryCount = latestDiscoveredCount;
        lastPersistedDiscoveryAt = nowMs;
      }

      if (options.onProgress) {
        try {
          await options.onProgress({
            jobId,
            runId: runId.toHexString(),
            siteId,
            phase: "discovery",
            pagesDiscovered: latestDiscoveredCount,
            pagesFetched: 0,
            pagesProcessed: 0,
            pagesRelevant: 0,
            pagesChanged: 0,
            pagesErrored: 0,
            currentUrl: discoveryProgress.currentUrl,
            discoveryStage: discoveryProgress.stage,
            discoveryVisitedSitemaps: discoveryProgress.visitedSitemaps,
            discoveryQueuedSitemaps: discoveryProgress.queuedSitemaps,
            discoveryVisitedPages: discoveryProgress.visitedPages,
            discoveryQueuedPages: discoveryProgress.queuedPages,
            discoverySitemapCount: discoveryProgress.sitemapCount,
            discoveryCrawlCount: discoveryProgress.crawlCount
          });
        } catch {
          // Progress callbacks should never fail the scan job.
        }
      }
    };

    const discovery = await discoverDocsUrls({
      baseUrl: site.baseUrl,
      maxPages: site.maxPages,
      maxRunMinutes: site.maxRunMinutes,
      robotsPolicy: site.robotsPolicy,
      onProgress: async (progress) => {
        await emitDiscoveryProgress(progress);
        await ensureNotCancelledDuringDiscovery();
      }
    });

    const pageMetricsInput: Array<{
      mentionCounts: MentionCounts;
      classification: "exclusive" | "comparative" | "absent";
      competitorOnly: boolean;
      ruleMatches: string[];
    }> = [];

    const currentPathPrefixes = Array.from(new Set(discovery.urls.map((url) => getPathPrefix(url))));

    let pagesFetched = 0;
    let pagesProcessed = 0;
    let pagesRelevant = 0;
    let pagesChanged = 0;
    let pagesErrored = 0;

    const persistProgress = async (currentUrl?: string) => {
      await runs.updateOne(
        { _id: runId },
        {
          $set: {
            pagesDiscovered: discovery.urls.length,
            pagesFetched,
            pagesProcessed,
            pagesRelevant,
            pagesChanged,
            pagesErrored,
            pathPrefixes: currentPathPrefixes
          }
        }
      );

      if (options.onProgress) {
        try {
          await options.onProgress({
            jobId,
            runId: runId.toHexString(),
            siteId,
            phase: "processing",
            pagesDiscovered: discovery.urls.length,
            pagesFetched,
            pagesProcessed,
            pagesRelevant,
            pagesChanged,
            pagesErrored,
            currentUrl
          });
        } catch {
          // Progress callbacks should never fail the scan job.
        }
      }
    };

    await persistProgress();

    for (const url of discovery.urls) {
      try {
        await ensureNotCancelled();

        const fetched = await fetchPageWithRetries(url, {
          crawlDelayMs:
            site.robotsPolicy === "respect" && discovery.robotsRules.crawlDelaySeconds
              ? discovery.robotsRules.crawlDelaySeconds * 1000
              : undefined
        });

        pagesFetched += 1;

        const canonicalUrl = normalizeUrl(fetched.finalUrl || url);
        const urlHash = hashString(canonicalUrl);

        let title = canonicalUrl;
        let markdown = "";
        let language = "unknown";
        let mentionCounts = createZeroMentionCounts();
        let excerpts: Awaited<ReturnType<typeof analyzeMentions>>["excerpts"] = [];
        let expressionMatches: string[] = [];

        if (fetched.status >= 200 && fetched.status < 400 && fetched.contentType.includes("text/html")) {
          const converted = await htmlToMarkdown(fetched.html, canonicalUrl);
          title = converted.title;
          markdown = converted.markdown;
          language = normalizeLanguage(converted.language, canonicalUrl);

          if (site.languageScope === "en" && language === "en") {
            const analysis = analyzeMentions(markdown);
            mentionCounts = analysis.mentionCounts;
            excerpts = analysis.excerpts;
            expressionMatches = computeRuleMatches(markdown, mentionCounts, compiledRules);
          }
        }

        const classificationResult = classifyPage(mentionCounts);
        const competitorMentions = getCompetitorMentionTotal(mentionCounts);
        const mongoMentions = mentionCounts[PRIMARY_TECH_ID] ?? 0;
        const isRelevant =
          site.languageScope === "en" &&
          language === "en" &&
          (mongoMentions > 0 || competitorMentions > 0 || expressionMatches.length > 0);

        pagesProcessed += 1;

        if (!isRelevant) {
          continue;
        }

        pagesRelevant += 1;
        const previousSnapshot = await snapshots.findOne(
          {
            siteId: site._id as ObjectId,
            urlHash,
            runId: { $ne: runId }
          },
          {
            sort: {
              fetchedAt: -1
            }
          }
        );

        const diff = computeSnapshotDiff(
          previousSnapshot?.markdown ?? null,
          markdown,
          previousSnapshot?.mentionCounts ?? createZeroMentionCounts(),
          mentionCounts
        );

        if (diff.changed) {
          pagesChanged += 1;
        }

        const snapshotDoc = {
          siteId: site._id as ObjectId,
          runId,
          url,
          canonicalUrl,
          urlHash,
          title,
          httpStatus: fetched.status,
          fetchedAt: new Date(),
          contentHash: hashString(markdown),
          markdown,
          language,
          mentionCounts,
          classification: classificationResult.classification,
          competitorOnly: classificationResult.competitorOnly,
          expressionMatches,
          excerpts,
          diff
        };

        await snapshots.insertOne(snapshotDoc);

        pageMetricsInput.push({
          mentionCounts,
          classification: classificationResult.classification,
          competitorOnly: classificationResult.competitorOnly,
          ruleMatches: expressionMatches
        });
      } catch (pageError) {
        if (isScanCancelledError(pageError)) {
          throw pageError;
        }
        pagesErrored += 1;
      } finally {
        await persistProgress(url);
      }
    }

    await ensureNotCancelled();

    const summary = summarizeRunFromPages(pageMetricsInput, {
      totalPages: discovery.urls.length
    });

    const finishedAt = new Date();
    const runCompletionResult = await runs.updateOne(
      { _id: runId, status: { $ne: "cancelled" } },
      {
        $set: {
          status: "succeeded",
          finishedAt,
          pagesDiscovered: discovery.urls.length,
          pagesFetched,
          pagesProcessed,
          pagesRelevant,
          pagesChanged,
          pagesErrored,
          pathPrefixes: currentPathPrefixes,
          summaryMetrics: summary
        }
      }
    );

    if (runCompletionResult.matchedCount === 0) {
      throw new ScanCancelledError(`Scan cancelled for job ${job._id!.toHexString()}`);
    }

    await sites.updateOne(
      { _id: site._id },
      {
        $set: {
          lastRunAt: finishedAt,
          updatedAt: finishedAt
        }
      }
    );

    const previousRuns = await runs
      .find(
        {
          siteId: site._id as ObjectId,
          _id: { $ne: runId },
          status: "succeeded"
        },
        {
          sort: {
            startedAt: -1
          },
          limit: 3
        }
      )
      .toArray();

    const previousPathPrefixes = previousRuns.length > 0 ? previousRuns[0].pathPrefixes ?? [] : [];

    const alerts = generateAlerts({
      siteId: site._id as ObjectId,
      runId,
      currentSummary: summary,
      previousRuns,
      currentPathPrefixes,
      previousPathPrefixes,
      currentTotalPages: discovery.urls.length
    });

    if (alerts.length > 0) {
      await alertsCollection.insertMany(alerts);
    }

    await incrementDailyMetrics(site._id as ObjectId, finishedAt, summary);

    return {
      _id: runId,
      ...newRun,
      status: "succeeded",
      finishedAt,
      pagesDiscovered: discovery.urls.length,
      pagesFetched,
      pagesProcessed,
      pagesRelevant,
      pagesChanged,
      pagesErrored,
      pathPrefixes: currentPathPrefixes,
      summaryMetrics: summary
    };
  } catch (error) {
    const isCancelled = isScanCancelledError(error);

    await runs.updateOne(
      { _id: runId },
      {
        $set: {
          status: isCancelled ? "cancelled" : "failed",
          finishedAt: new Date()
        }
      }
    );
    throw error;
  }
}
