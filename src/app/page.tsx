import { DeleteSiteButton } from "@/components/delete-site-button";
import Link from "next/link";

import { CancelScanButton } from "@/components/cancel-scan-button";
import { PurgeSiteButton } from "@/components/purge-site-button";
import { SiteCreateForm } from "@/components/site-create-form";
import { SiteNameInlineEditor } from "@/components/site-name-inline-editor";
import { RunSiteButton } from "@/components/run-site-button";
import { SiteRunProgressInline } from "@/components/site-run-progress-inline";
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
          totalRelevantPages: run.summaryMetrics.totalRelevantPages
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

  const sites = await sitesCollection.find({}).sort({ createdAt: -1 }).toArray();

  return Promise.all(
    sites.map(async (site) => {
      const [latestRun, openAlertCount, runningJob] = await Promise.all([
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
            status: "running"
          },
          {
            projection: { _id: 1 }
          }
        )
      ]);

      return {
        site,
        latestRun,
        openAlertCount,
        isJobRunning: Boolean(runningJob)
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
              {rows.map(({ site, latestRun, openAlertCount, isJobRunning }) => (
                <tr key={site._id?.toHexString()}>
                  <td className="site-cell">
                    {site._id ? (
                      <SiteNameInlineEditor siteId={site._id.toHexString()} name={site.name} />
                    ) : (
                      <Link href={`/sites/${site._id?.toHexString()}`}>{site.name}</Link>
                    )}
                    <a href={site.baseUrl} target="_blank" rel="noreferrer">
                      {site.baseUrl}
                    </a>
                  </td>
                  <td>{latestRun?.startedAt ? new Date(latestRun.startedAt).toLocaleString() : "Never"}</td>
                  <td className="progress-cell">
                    {site._id ? (
                      <SiteRunProgressInline siteId={site._id.toHexString()} initialRun={toInlineRunPayload(latestRun)} />
                    ) : null}
                  </td>
                  <td>{latestRun ? `${(latestRun.summaryMetrics.coverageRate * 100).toFixed(1)}%` : "-"}</td>
                  <td>{latestRun?.summaryMetrics.totalPages ?? latestRun?.pagesDiscovered ?? 0}</td>
                  <td>{latestRun?.summaryMetrics.totalRelevantPages ?? latestRun?.pagesRelevant ?? 0}</td>
                  <td>{latestRun?.summaryMetrics.pagesCompetitorOnly ?? 0}</td>
                  <td>{openAlertCount}</td>
                  <td style={{ display: "flex", gap: 6 }}>
                    {site._id ? (
                      isJobRunning ? (
                        <CancelScanButton siteId={site._id.toHexString()} />
                      ) : (
                        <>
                          <RunSiteButton siteId={site._id.toHexString()} />
                          <PurgeSiteButton siteId={site._id.toHexString()} />
                          <DeleteSiteButton siteId={site._id.toHexString()} siteName={site.name} />
                        </>
                      )
                    ) : null}
                  </td>
                </tr>
              ))}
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
