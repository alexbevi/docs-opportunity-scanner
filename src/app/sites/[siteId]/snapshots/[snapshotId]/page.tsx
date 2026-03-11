import Link from "next/link";
import { notFound } from "next/navigation";

import { SnapshotExcludeButton } from "@/components/snapshot-exclude-button";
import { SnapshotMentionViewer } from "@/components/snapshot-mention-viewer";
import { StatusBadge } from "@/components/status-badge";
import { UiCard } from "@/components/ui-card";
import { DEFAULT_COMPETITOR_IDS, DEFAULT_TECHS, PRIMARY_TECH_ID } from "@/lib/constants";
import { ensureAppSetup } from "@/lib/api/bootstrap";
import { parseObjectId } from "@/lib/api/validation";
import { getPageSnapshotsCollection } from "@/lib/db/collections";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ siteId: string; snapshotId: string }>;
}

function toMentionRows(mentionCounts: Record<string, number>) {
  return [PRIMARY_TECH_ID, ...DEFAULT_COMPETITOR_IDS].map((techId) => ({
    techId,
    count: mentionCounts[techId] ?? 0
  }));
}

export default async function SnapshotDetailPage({ params }: PageProps) {
  await ensureAppSetup();

  const { siteId, snapshotId } = await params;
  const siteObjectId = parseObjectId(siteId);
  const snapshotObjectId = parseObjectId(snapshotId);

  const snapshots = await getPageSnapshotsCollection();
  const snapshot = await snapshots.findOne({
    _id: snapshotObjectId,
    siteId: siteObjectId
  });

  if (!snapshot) {
    notFound();
  }

  const history = await snapshots
    .find({
      siteId: siteObjectId,
      urlHash: snapshot.urlHash
    })
    .sort({ fetchedAt: -1 })
    .limit(20)
    .toArray();

  const snapshotMarkdown = snapshot.markdown.slice(0, 20000);
  const mentionRows = toMentionRows(snapshot.mentionCounts).map((row) => ({
    ...row,
    delta: snapshot.diff.mentionDelta[row.techId] ?? 0
  }));
  const techAliases = Object.fromEntries(DEFAULT_TECHS.map((tech) => [tech.id, tech.aliases]));

  return (
    <div className="grid" style={{ gap: 12 }}>
      <UiCard as="section" className="grid" style={{ gap: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
          <Link href={`/sites/${siteId}`}>Back to site</Link>
          <SnapshotExcludeButton
            siteId={siteId}
            snapshotId={snapshotId}
            excluded={snapshot.excluded === true}
          />
        </div>
        <h1 style={{ margin: 0 }}>{snapshot.title || snapshot.canonicalUrl}</h1>
        <p className="muted" style={{ margin: 0 }}>
          <a href={snapshot.canonicalUrl} target="_blank" rel="noreferrer">
            {snapshot.canonicalUrl}
          </a>
        </p>

        <div className="metrics-row">
          <div className="metric-box">
            <span className="muted">Classification</span>
            <span className="metric-value" style={{ fontSize: 18 }}>
              <StatusBadge value={snapshot.classification} context="classification" />
            </span>
          </div>
          <div className="metric-box">
            <span className="muted">Mongo Mentions</span>
            <span className="metric-value">{snapshot.mentionCounts[PRIMARY_TECH_ID] ?? 0}</span>
          </div>
          <div className="metric-box">
            <span className="muted">Added Lines</span>
            <span className="metric-value">{snapshot.diff.addedLines}</span>
          </div>
          <div className="metric-box">
            <span className="muted">Removed Lines</span>
            <span className="metric-value">{snapshot.diff.removedLines}</span>
          </div>
          <div className="metric-box">
            <span className="muted">Changed</span>
            <span className="metric-value">{snapshot.diff.changed ? "Yes" : "No"}</span>
          </div>
          <div className="metric-box">
            <span className="muted">Excluded</span>
            <span className="metric-value">{snapshot.excluded === true ? "Yes" : "No"}</span>
          </div>
        </div>
        {snapshot.excludedAt ? (
          <p className="muted" style={{ margin: 0 }}>
            Excluded on {new Date(snapshot.excludedAt).toLocaleString()}
          </p>
        ) : null}
      </UiCard>

      <SnapshotMentionViewer markdown={snapshotMarkdown} mentionRows={mentionRows} techAliases={techAliases} />

      <UiCard as="section">
        <h2 className="card-title">Relevant Excerpts</h2>
        {snapshot.excerpts.length === 0 ? <p className="muted">No excerpts captured.</p> : null}
        <div className="grid" style={{ gap: 8 }}>
          {snapshot.excerpts.map((excerpt, index) => (
            <article key={`${excerpt.techId}-${index}`} className="metric-box">
              <strong>{excerpt.techId}</strong>
              <p style={{ margin: "6px 0 0" }}>{excerpt.snippet}</p>
            </article>
          ))}
        </div>
      </UiCard>

      <UiCard as="section">
        <h2 className="card-title">Snapshot History</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Fetched At</th>
                <th>Run ID</th>
                <th>Mongo Mentions</th>
                <th>Competitor Only</th>
                <th>Excluded</th>
              </tr>
            </thead>
            <tbody>
              {history.map((item) => (
                <tr key={item._id?.toHexString()}>
                  <td>{new Date(item.fetchedAt).toLocaleString()}</td>
                  <td>{item.runId.toHexString()}</td>
                  <td>{item.mentionCounts[PRIMARY_TECH_ID] ?? 0}</td>
                  <td>{item.competitorOnly ? "Yes" : "No"}</td>
                  <td>{item.excluded === true ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </UiCard>

    </div>
  );
}
