import Link from "next/link";
import { notFound } from "next/navigation";

import { AckAlertButton } from "@/components/ack-alert-button";
import { LiveRunProgress } from "@/components/live-run-progress";
import { SiteLiveRunKeyMetrics } from "@/components/site-live-run-key-metrics";
import { SiteActionButtons } from "@/components/site-action-buttons";
import {
  ClassificationTrendChart,
  CoverageTrendChart,
  MentionTrendChart
} from "@/components/trend-charts";
import { RulesetEditor } from "@/components/ruleset-editor";
import { SiteSectionsTabs } from "@/components/site-sections-tabs";
import { StatusBadge } from "@/components/status-badge";
import { UiCard } from "@/components/ui-card";
import { DEFAULT_COMPETITOR_IDS, PRIMARY_TECH_ID } from "@/lib/constants";
import {
  getAlertsCollection,
  getDailyMetricsCollection,
  getPageSnapshotsCollection,
  getScanJobsCollection,
  getRulesetsCollection,
  getScanRunsCollection,
  getSitesCollection
} from "@/lib/db/collections";
import { ensureAppSetup } from "@/lib/api/bootstrap";
import { parseObjectId } from "@/lib/api/validation";
import { ensureGlobalRuleset } from "@/lib/rules/defaults";
import { applyExcludedSnapshotFilter, normalizeExcludedFilter } from "@/lib/snapshots/excluded-filter";
import { getSnapshotPagination } from "@/lib/snapshots/pagination";

export const dynamic = "force-dynamic";

interface LiveRunProgressPayload {
  status: "running" | "succeeded" | "failed" | "cancelled";
  startedAt: string;
  finishedAt?: string | null;
  pagesDiscovered: number;
  pagesFetched: number;
  pagesProcessed: number;
  pagesRelevant: number;
  pagesChanged: number;
  pagesErrored: number;
  summaryMetrics?: {
    totalPages: number;
    totalRelevantPages: number;
    relevantPageRate: number;
  };
}

interface RunCountsPayload {
  pagesDiscovered: number;
  pagesRelevant: number;
  summaryMetrics?: {
    totalPages: number;
    totalRelevantPages: number;
    pagesCompetitorOnly: number;
  };
}

interface PageProps {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{
    classification?: string;
    tech?: string;
    changed?: string;
    excluded?: string;
    page?: string;
    pageSize?: string;
    runId?: string;
  }>;
}

function competitorTotal(mentionCounts: Record<string, number>): number {
  return DEFAULT_COMPETITOR_IDS.reduce((sum, techId) => sum + (mentionCounts[techId] ?? 0), 0);
}

function toLiveRunProgressPayload(run: {
  status: "running" | "succeeded" | "failed" | "cancelled";
  startedAt: string | Date;
  finishedAt?: string | Date | null;
  pagesDiscovered: number;
  pagesFetched: number;
  pagesProcessed: number;
  pagesRelevant: number;
  pagesChanged: number;
  pagesErrored: number;
  summaryMetrics?: {
    totalPages: number;
    totalRelevantPages: number;
    relevantPageRate: number;
  };
} | null): LiveRunProgressPayload | null {
  if (!run) {
    return null;
  }

  return {
    status: run.status,
    startedAt: new Date(run.startedAt).toISOString(),
    finishedAt: run.finishedAt ? new Date(run.finishedAt).toISOString() : null,
    pagesDiscovered: run.pagesDiscovered,
    pagesFetched: run.pagesFetched,
    pagesProcessed: run.pagesProcessed,
    pagesRelevant: run.pagesRelevant,
    pagesChanged: run.pagesChanged,
    pagesErrored: run.pagesErrored,
    summaryMetrics: run.summaryMetrics
      ? {
          totalPages: run.summaryMetrics.totalPages,
          totalRelevantPages: run.summaryMetrics.totalRelevantPages,
          relevantPageRate: run.summaryMetrics.relevantPageRate
        }
      : undefined
  };
}

function toRunCountsPayload(run: {
  pagesDiscovered: number;
  pagesRelevant: number;
  summaryMetrics?: {
    totalPages: number;
    totalRelevantPages: number;
    pagesCompetitorOnly: number;
  };
} | null): RunCountsPayload | null {
  if (!run) {
    return null;
  }

  return {
    pagesDiscovered: run.pagesDiscovered,
    pagesRelevant: run.pagesRelevant,
    summaryMetrics: run.summaryMetrics
      ? {
          totalPages: run.summaryMetrics.totalPages,
          totalRelevantPages: run.summaryMetrics.totalRelevantPages,
          pagesCompetitorOnly: run.summaryMetrics.pagesCompetitorOnly
        }
      : undefined
  };
}

function buildDrilldownHref(
  siteId: string,
  filters: {
    classification?: string;
    tech?: string;
    changed?: string;
    excluded?: string;
    page?: string;
    pageSize?: string;
    runId?: string;
  },
  overrides: Partial<{
    classification: string;
    tech: string;
    changed: string;
    excluded: string;
    page: string;
    pageSize: string;
    runId: string;
  }>
): string {
  const params = new URLSearchParams();
  const merged = {
    classification: filters.classification ?? "",
    tech: filters.tech ?? "",
    changed: filters.changed ?? "",
    excluded: filters.excluded ?? "",
    page: filters.page ?? "",
    pageSize: filters.pageSize ?? "",
    runId: filters.runId ?? "",
    ...overrides
  };

  if (merged.runId) {
    params.set("runId", merged.runId);
  }
  if (merged.classification) {
    params.set("classification", merged.classification);
  }
  if (merged.tech) {
    params.set("tech", merged.tech);
  }
  if (merged.changed) {
    params.set("changed", merged.changed);
  }
  if (merged.excluded && merged.excluded !== "hide") {
    params.set("excluded", merged.excluded);
  }
  if (merged.pageSize && merged.pageSize !== "25") {
    params.set("pageSize", merged.pageSize);
  }
  if (merged.page && merged.page !== "1") {
    params.set("page", merged.page);
  }

  const query = params.toString();
  return query.length > 0 ? `/sites/${siteId}?${query}` : `/sites/${siteId}`;
}

export default async function SiteDetailPage({ params, searchParams }: PageProps) {
  await ensureAppSetup();

  const { siteId } = await params;
  const filters = await searchParams;

  const siteObjectId = parseObjectId(siteId);

  const [sites, jobsCollection, runsCollection, snapshotsCollection, alertsCollection, dailyCollection, rulesetsCollection] =
    await Promise.all([
    getSitesCollection(),
    getScanJobsCollection(),
    getScanRunsCollection(),
    getPageSnapshotsCollection(),
    getAlertsCollection(),
    getDailyMetricsCollection(),
    getRulesetsCollection()
  ]);

  const site = await sites.findOne({ _id: siteObjectId });
  if (!site) {
    notFound();
  }

  const siteRuleset = await rulesetsCollection.findOne({
    scope: "site",
    siteId: siteObjectId,
    isActive: true
  });
  const activeRuleset = siteRuleset ?? (await ensureGlobalRuleset());
  const rulesetSource = siteRuleset ? "site" : "global";

  const runs = await runsCollection
    .find({ siteId: siteObjectId })
    .sort({ startedAt: -1 })
    .limit(60)
    .toArray();

  const activeJob = await jobsCollection.findOne(
    {
      siteId: siteObjectId,
      status: { $in: ["pending", "running"] }
    },
    {
      projection: { _id: 1 },
      sort: { createdAt: -1 }
    }
  );
  const hasActiveJob = Boolean(activeJob);

  const selectedRun = filters.runId
    ? runs.find((run) => run._id?.toHexString() === filters.runId)
    : runs[0];
  const excludedFilter = normalizeExcludedFilter(filters.excluded);

  const snapshotsQuery: Record<string, unknown> = {
    siteId: siteObjectId,
    runId: selectedRun?._id
  };

  if (filters.classification) {
    snapshotsQuery.classification = filters.classification;
  }

  if (filters.changed === "true") {
    snapshotsQuery["diff.changed"] = true;
  }

  if (filters.tech) {
    snapshotsQuery[`mentionCounts.${filters.tech}`] = { $gt: 0 };
  }

  applyExcludedSnapshotFilter(snapshotsQuery, excludedFilter);

  const snapshotCount = selectedRun?._id ? await snapshotsCollection.countDocuments(snapshotsQuery) : 0;
  const snapshotPagination = getSnapshotPagination(snapshotCount, filters.page, filters.pageSize);
  const snapshots = selectedRun?._id
    ? await (async () => {
        const cursor = snapshotsCollection
          .find(snapshotsQuery)
          .sort({ [`mentionCounts.${PRIMARY_TECH_ID}`]: -1, canonicalUrl: 1 })
          .skip(snapshotPagination.skip);

        if (snapshotPagination.pageSize !== null) {
          cursor.limit(snapshotPagination.pageSize);
        }

        return cursor.toArray();
      })()
    : [];

  const openAlerts = await alertsCollection
    .find({ siteId: siteObjectId, status: "open" })
    .sort({ createdAt: -1 })
    .limit(50)
    .toArray();

  const dailyMetrics = await dailyCollection.find({ siteId: siteObjectId }).sort({ date: 1 }).limit(180).toArray();

  const runSeries = [...runs]
    .reverse()
    .map((run) => ({
      label: new Date(run.startedAt).toISOString().slice(0, 10),
      mongoMentions: run.summaryMetrics.mongoMentions,
      competitorMentions: run.summaryMetrics.competitorMentionsTotal,
      coverageRate: run.summaryMetrics.coverageRate,
      exclusive: run.summaryMetrics.pagesExclusive,
      comparative: run.summaryMetrics.pagesComparative,
      absent: run.summaryMetrics.pagesAbsent
    }));

  const dailySeries = dailyMetrics.map((item) => ({
    label: item.date,
    mongoMentions: item.mongoMentions,
    competitorMentions: Object.values(item.competitorMentionsByTech ?? {}).reduce(
      (sum, value) => sum + value,
      0
    ),
    coverageRate: item.coverageRate,
    exclusive: item.classCounts.exclusive,
    comparative: item.classCounts.comparative,
    absent: item.classCounts.absent
  }));

  const latestRun = runs[0];
  const statsSection = (
    <div className="grid" style={{ gap: 12 }}>
      {site._id ? (
        <LiveRunProgress
          siteId={site._id.toHexString()}
          initialRun={toLiveRunProgressPayload(latestRun)}
          initialHasActiveJob={hasActiveJob}
        />
      ) : null}

      <section className="grid grid-2">
        <UiCard as="article">
          <h2 className="card-title">Mention Trend (Per Run)</h2>
          <MentionTrendChart data={runSeries} />
        </UiCard>
        <UiCard as="article">
          <h2 className="card-title">Coverage Trend (Daily)</h2>
          <CoverageTrendChart data={dailySeries} />
        </UiCard>
      </section>

      <UiCard as="section">
        <h2 className="card-title">Classification Trend</h2>
        <ClassificationTrendChart data={runSeries} />
      </UiCard>
    </div>
  );
  const matchDetailsSection = latestRun ? (
    <UiCard as="section" className="grid" style={{ gap: 10 }}>
      <h2 className="card-title">Latest Match Details</h2>
      <div className="grid grid-2">
        <div>
          <h3 style={{ marginTop: 0 }}>Pages With Mentions By Technology</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Technology</th>
                  <th>Pages Matched</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(latestRun.summaryMetrics.matchDetails.pagesWithTech ?? {})
                  .filter(([, count]) => count > 0)
                  .sort((a, b) => b[1] - a[1])
                  .map(([techId, count]) => (
                    <tr key={techId}>
                      <td>{techId}</td>
                      <td>{count}</td>
                    </tr>
                  ))}
                {Object.entries(latestRun.summaryMetrics.matchDetails.pagesWithTech ?? {}).filter(([, count]) => count > 0)
                  .length === 0 ? (
                  <tr>
                    <td colSpan={2} className="muted">
                      No technology matches recorded for this run.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
        <div>
          <h3 style={{ marginTop: 0 }}>Rule Match Counts</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Rule</th>
                  <th>Matched Pages</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(latestRun.summaryMetrics.matchDetails.ruleMatches ?? {})
                  .sort((a, b) => b[1] - a[1])
                  .map(([ruleId, count]) => (
                    <tr key={ruleId}>
                      <td>{ruleId}</td>
                      <td>{count}</td>
                    </tr>
                  ))}
                {Object.keys(latestRun.summaryMetrics.matchDetails.ruleMatches ?? {}).length === 0 ? (
                  <tr>
                    <td colSpan={2} className="muted">
                      No rule matches recorded for this run.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </UiCard>
  ) : (
    <UiCard as="section">
      <h2 className="card-title">Latest Match Details</h2>
      <p className="muted" style={{ marginBottom: 0 }}>
        No run data available yet.
      </p>
    </UiCard>
  );
  const rulesSection = (
    <RulesetEditor
      siteId={siteId}
      source={rulesetSource}
      competitors={activeRuleset.competitors}
      expressionRules={activeRuleset.expressionRules}
    />
  );
  const alertsSection = (
    <UiCard as="section">
      <h2 className="card-title">Open Alerts</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Created</th>
              <th>Type</th>
              <th>Severity</th>
              <th>Title</th>
              <th>Details</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {openAlerts.map((alert) => (
              <tr key={alert._id?.toHexString()}>
                <td>{new Date(alert.createdAt).toLocaleString()}</td>
                <td>{alert.type}</td>
                <td>
                  <StatusBadge value={alert.severity} context="severity" />
                </td>
                <td>{alert.title}</td>
                <td>{alert.details}</td>
                <td>
                  {alert._id ? <AckAlertButton alertId={alert._id.toHexString()} disabled={alert.status !== "open"} /> : null}
                </td>
              </tr>
            ))}
            {openAlerts.length === 0 ? (
              <tr>
                <td colSpan={6} className="muted">
                  No open alerts.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </UiCard>
  );

  return (
    <div className="grid" style={{ gap: 12 }}>
      <UiCard as="section" className="grid" style={{ gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
          <div>
            <h1 style={{ margin: 0 }}>{site.name}</h1>
            <p className="muted" style={{ margin: "6px 0 0" }}>
              <a href={site.baseUrl} target="_blank" rel="noreferrer">
                {site.baseUrl}
              </a>
            </p>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {site._id ? (
              <SiteActionButtons
                siteId={site._id.toHexString()}
                siteName={site.name}
                redirectToHome
                initialHasActiveJob={hasActiveJob}
              />
            ) : null}
          </div>
        </div>

        <div className="metrics-row">
          <div className="metric-box">
            <span className="muted">Latest Run</span>
            <span className="metric-value">{latestRun ? new Date(latestRun.startedAt).toLocaleString() : "Never"}</span>
          </div>
          <div className="metric-box">
            <span className="muted">Mongo Mentions</span>
            <span className="metric-value">{latestRun?.summaryMetrics.mongoMentions ?? 0}</span>
          </div>
          <div className="metric-box">
            <span className="muted">Competitor Mentions</span>
            <span className="metric-value">{latestRun?.summaryMetrics.competitorMentionsTotal ?? 0}</span>
          </div>
          <div className="metric-box">
            <span className="muted">Coverage Rate</span>
            <span className="metric-value">
              {latestRun ? `${(latestRun.summaryMetrics.coverageRate * 100).toFixed(1)}%` : "0%"}
            </span>
          </div>
          {site._id ? (
            <SiteLiveRunKeyMetrics
              siteId={site._id.toHexString()}
              initialRun={toRunCountsPayload(latestRun)}
              initialHasActiveJob={hasActiveJob}
            />
          ) : (
            <>
              <div className="metric-box">
                <span className="muted">Competitor-Only Pages</span>
                <span className="metric-value">{latestRun?.summaryMetrics.pagesCompetitorOnly ?? 0}</span>
              </div>
              <div className="metric-box">
                <span className="muted">Total Pages</span>
                <span className="metric-value">{latestRun?.summaryMetrics.totalPages ?? latestRun?.pagesDiscovered ?? 0}</span>
              </div>
              <div className="metric-box">
                <span className="muted">Relevant Pages</span>
                <span className="metric-value">{latestRun?.summaryMetrics.totalRelevantPages ?? latestRun?.pagesRelevant ?? 0}</span>
              </div>
            </>
          )}
        </div>
      </UiCard>

      <SiteSectionsTabs
        stats={statsSection}
        matchDetails={matchDetailsSection}
        rules={rulesSection}
        alerts={alertsSection}
      />

      <UiCard as="section" className="grid" style={{ gap: 10 }}>
        <h2 className="card-title">Page Drilldown</h2>

        <form method="GET" className="form-grid">
          <input type="hidden" name="page" value="1" />
          <div>
            <label htmlFor="runId">Run</label>
            <select id="runId" name="runId" defaultValue={filters.runId ?? selectedRun?._id?.toHexString() ?? ""}>
              {runs.map((run) => (
                <option key={run._id?.toHexString()} value={run._id?.toHexString()}>
                  {new Date(run.startedAt).toLocaleString()}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="classification">Classification</label>
            <select id="classification" name="classification" defaultValue={filters.classification ?? ""}>
              <option value="">All</option>
              <option value="exclusive">Exclusive</option>
              <option value="comparative">Comparative</option>
              <option value="absent">Absent</option>
            </select>
          </div>
          <div>
            <label htmlFor="tech">Technology Mention</label>
            <select id="tech" name="tech" defaultValue={filters.tech ?? ""}>
              <option value="">Any</option>
              <option value="mongodb">MongoDB</option>
              {DEFAULT_COMPETITOR_IDS.map((techId) => (
                <option key={techId} value={techId}>
                  {techId}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="changed">Changed Since Previous Snapshot</label>
            <select id="changed" name="changed" defaultValue={filters.changed ?? ""}>
              <option value="">All</option>
              <option value="true">Changed Only</option>
            </select>
          </div>
          <div>
            <label htmlFor="excluded">Excluded Pages</label>
            <select id="excluded" name="excluded" defaultValue={excludedFilter}>
              <option value="hide">Hide Excluded</option>
              <option value="include">Include Excluded</option>
              <option value="only">Only Excluded</option>
            </select>
          </div>
          <div>
            <label htmlFor="pageSize">Results Per Page</label>
            <select id="pageSize" name="pageSize" defaultValue={snapshotPagination.pageSizeParam}>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
              <option value="all">All</option>
            </select>
          </div>
          <div style={{ alignSelf: "end" }}>
            <button type="submit">Apply Filters</button>
          </div>
        </form>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap"
          }}
        >
          <p className="muted" style={{ margin: 0 }}>
            {snapshotPagination.totalItems === 0
              ? "Showing 0 results"
              : `Showing ${snapshotPagination.startItem}-${snapshotPagination.endItem} of ${snapshotPagination.totalItems}`}
          </p>
          {snapshotPagination.totalItems > 0 ? (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span className="muted">
                Page {snapshotPagination.page} of {snapshotPagination.totalPages}
              </span>
              {snapshotPagination.page > 1 ? (
                <Link
                  href={buildDrilldownHref(siteId, filters, {
                    page: String(snapshotPagination.page - 1),
                    pageSize: snapshotPagination.pageSizeParam
                  })}
                >
                  Previous
                </Link>
              ) : (
                <span className="muted">Previous</span>
              )}
              {snapshotPagination.page < snapshotPagination.totalPages ? (
                <Link
                  href={buildDrilldownHref(siteId, filters, {
                    page: String(snapshotPagination.page + 1),
                    pageSize: snapshotPagination.pageSizeParam
                  })}
                >
                  Next
                </Link>
              ) : (
                <span className="muted">Next</span>
              )}
            </div>
          ) : null}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Page</th>
                <th>Classification</th>
                <th>Mongo</th>
                <th>Competitors</th>
                <th>Changed</th>
                <th>Excluded</th>
                <th>Fetched</th>
              </tr>
            </thead>
            <tbody>
              {snapshots.map((snapshot) => (
                <tr key={snapshot._id?.toHexString()}>
                  <td>
                    <Link href={`/sites/${siteId}/snapshots/${snapshot._id?.toHexString()}`}>{snapshot.title || snapshot.canonicalUrl}</Link>
                    <div className="muted" style={{ fontSize: 12 }}>
                      <a href={snapshot.canonicalUrl} target="_blank" rel="noreferrer">
                        {snapshot.canonicalUrl}
                      </a>
                    </div>
                  </td>
                  <td>
                    <StatusBadge value={snapshot.classification} context="classification" />
                  </td>
                  <td>{snapshot.mentionCounts[PRIMARY_TECH_ID] ?? 0}</td>
                  <td>{competitorTotal(snapshot.mentionCounts)}</td>
                  <td>{snapshot.diff.changed ? "Yes" : "No"}</td>
                  <td>{snapshot.excluded === true ? "Yes" : "No"}</td>
                  <td>{new Date(snapshot.fetchedAt).toLocaleString()}</td>
                </tr>
              ))}
              {snapshots.length === 0 ? (
                <tr>
                  <td colSpan={7} className="muted">
                    No pages found for the selected filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </UiCard>
    </div>
  );
}
