import Link from "next/link";

import { SiteActionButtons } from "@/components/site-action-buttons";
import { SiteCreateForm } from "@/components/site-create-form";
import { SiteNameInlineEditor } from "@/components/site-name-inline-editor";
import { SiteRunProgressInline } from "@/components/site-run-progress-inline";
import { SiteRunSummaryCells } from "@/components/site-run-summary-cells";
import { UiCard } from "@/components/ui-card";
import { getAlertsCollection, getScanJobsCollection, getScanRunsCollection, getSitesCollection } from "@/lib/db/collections";
import { ensureAppSetup } from "@/lib/api/bootstrap";

export const dynamic = "force-dynamic";

interface InlineRunPayload {
  status: "running" | "succeeded" | "failed" | "cancelled";
  pagesDiscovered: number;
  pagesProcessed: number;
  pagesRelevant: number;
  summaryMetrics?: {
    totalPages: number;
    totalRelevantPages: number;
    pagesCompetitorOnly: number;
  };
}

function toInlineRunPayload(run: {
  status: "running" | "succeeded" | "failed" | "cancelled";
  pagesDiscovered: number;
  pagesProcessed: number;
  pagesRelevant: number;
  summaryMetrics?: {
    totalPages: number;
    totalRelevantPages: number;
    pagesCompetitorOnly: number;
  };
} | null): InlineRunPayload | null {
  if (!run) {
    return null;
  }

  return {
    status: run.status,
    pagesDiscovered: run.pagesDiscovered,
    pagesProcessed: run.pagesProcessed,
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

async function getDashboardRows() {
  await ensureAppSetup();

  const [sitesCollection, runsCollection, alertsCollection, jobsCollection] = await Promise.all([
    getSitesCollection(),
    getScanRunsCollection(),
    getAlertsCollection(),
    getScanJobsCollection()
  ]);

  const sites = (await sitesCollection.find({}).toArray()).sort((left, right) =>
    left.name.localeCompare(right.name, undefined, { sensitivity: "base" })
  );

  return Promise.all(
    sites.map(async (site) => {
      const [latestRun, openAlertCount, activeJob] = await Promise.all([
        runsCollection.findOne(
          { siteId: site._id },
          {
            sort: {
              startedAt: -1
            }
          }
        ),
        alertsCollection.countDocuments({ siteId: site._id, status: "open" }),
        jobsCollection.findOne(
          {
            siteId: site._id,
            status: { $in: ["pending", "running"] }
          },
          {
            projection: { _id: 1, status: 1 },
            sort: { createdAt: -1 }
          }
        )
      ]);

      const activeJobStatus =
        activeJob?.status === "pending" || activeJob?.status === "running" ? activeJob.status : null;

      return {
        site,
        latestRun,
        openAlertCount,
        hasActiveJob: Boolean(activeJobStatus),
        activeJobStatus
      };
    })
  );
}

export default async function HomePage() {
  const rows = await getDashboardRows();

  return (
    <div className="grid" style={{ gap: 12 }}>
      <SiteCreateForm />

      <UiCard as="section">
        <h2 className="card-title">Tracked Sites</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Site</th>
                <th>Last Run</th>
                <th>Progress</th>
                <th>Mongo Coverage</th>
                <th>Total Pages</th>
                <th>Relevant Pages</th>
                <th>Competitor-Only Pages</th>
                <th>Open Alerts</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ site, latestRun, openAlertCount, hasActiveJob, activeJobStatus }) => {
                const siteId = site._id?.toHexString();

                return (
                  <tr key={siteId ?? site.baseUrl}>
                    <td className="site-cell">
                      {siteId ? (
                        <SiteNameInlineEditor siteId={siteId} name={site.name} />
                      ) : (
                        <Link href={site.baseUrl}>{site.name}</Link>
                      )}
                      <a href={site.baseUrl} target="_blank" rel="noreferrer">
                        {site.baseUrl}
                      </a>
                    </td>
                    <td>{latestRun?.startedAt ? new Date(latestRun.startedAt).toLocaleString() : "Never"}</td>
                    <td className="progress-cell">
                      {siteId ? (
                        <SiteRunProgressInline
                          siteId={siteId}
                          initialRun={toInlineRunPayload(latestRun)}
                          initialHasActiveJob={hasActiveJob}
                          initialActiveJobStatus={activeJobStatus}
                        />
                      ) : null}
                    </td>
                    <td>{latestRun ? `${(latestRun.summaryMetrics.coverageRate * 100).toFixed(1)}%` : "-"}</td>
                    {siteId ? (
                      <SiteRunSummaryCells
                        siteId={siteId}
                        initialRun={toInlineRunPayload(latestRun)}
                        initialHasActiveJob={hasActiveJob}
                      />
                    ) : (
                      <>
                        <td>{latestRun?.summaryMetrics.totalPages ?? latestRun?.pagesDiscovered ?? 0}</td>
                        <td>{latestRun?.summaryMetrics.totalRelevantPages ?? latestRun?.pagesRelevant ?? 0}</td>
                        <td>{latestRun?.summaryMetrics.pagesCompetitorOnly ?? 0}</td>
                      </>
                    )}
                    <td>{openAlertCount}</td>
                    <td style={{ display: "flex", gap: 6 }}>
                      {siteId ? (
                        <SiteActionButtons siteId={siteId} siteName={site.name} initialHasActiveJob={hasActiveJob} />
                      ) : null}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="muted">
                    No sites yet. Create one above to start scanning.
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
