"use client";

import { useEffect, useMemo, useState } from "react";

interface RunSummary {
  totalPages: number;
  totalRelevantPages: number;
  relevantPageRate: number;
}

interface RunProgressData {
  status: "running" | "succeeded" | "failed" | "cancelled";
  startedAt: string | Date;
  finishedAt?: string | Date | null;
  pagesDiscovered: number;
  pagesFetched: number;
  pagesProcessed: number;
  pagesRelevant: number;
  pagesChanged: number;
  pagesErrored: number;
  summaryMetrics?: RunSummary;
}

function toPercent(processed: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round((processed / total) * 100)));
}

export function LiveRunProgress({
  siteId,
  initialRun
}: {
  siteId: string;
  initialRun?: RunProgressData | null;
}) {
  const [run, setRun] = useState<RunProgressData | null>(initialRun ?? null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const poll = async () => {
      try {
        const response = await fetch(`/api/sites/${siteId}/runs?limit=1`, { cache: "no-store" });
        if (!response.ok) {
          throw new Error("Failed to load run progress");
        }

        const body = (await response.json()) as { items?: RunProgressData[] };
        const latest = body.items?.[0] ?? null;
        if (!mounted) {
          return;
        }

        setRun(latest);
        setError(null);
      } catch (pollError) {
        if (mounted) {
          setError(pollError instanceof Error ? pollError.message : "Failed to load progress");
        }
      }
    };

    void poll();
    const timer = window.setInterval(() => {
      void poll();
    }, 2500);

    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, [siteId]);

  const progressPct = useMemo(() => {
    if (!run) {
      return 0;
    }
    return toPercent(run.pagesProcessed, run.pagesDiscovered);
  }, [run]);

  if (!run) {
    return (
      <div className="card">
        <h2 className="card-title">Live Scrape Progress</h2>
        <p className="muted" style={{ margin: 0 }}>
          No run has started yet.
        </p>
      </div>
    );
  }

  return (
    <div className="card grid" style={{ gap: 10 }}>
      <h2 className="card-title">Live Scrape Progress</h2>

      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <span className={`badge ${run.status === "running" ? "comparative" : run.status === "succeeded" ? "exclusive" : "absent"}`}>
          {run.status}
        </span>
        <span className="muted">Started: {new Date(run.startedAt).toLocaleString()}</span>
        {run.finishedAt ? <span className="muted">Finished: {new Date(run.finishedAt).toLocaleString()}</span> : null}
      </div>

      <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPct}>
        <div className="progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      <div className="metrics-row">
        <div className="metric-box">
          <span className="muted">Total Pages</span>
          <span className="metric-value">{run.summaryMetrics?.totalPages ?? run.pagesDiscovered}</span>
        </div>
        <div className="metric-box">
          <span className="muted">Processed</span>
          <span className="metric-value">
            {run.pagesProcessed} / {run.pagesDiscovered}
          </span>
        </div>
        <div className="metric-box">
          <span className="muted">Relevant Pages</span>
          <span className="metric-value">{run.summaryMetrics?.totalRelevantPages ?? run.pagesRelevant}</span>
        </div>
        <div className="metric-box">
          <span className="muted">Changed Relevant Pages</span>
          <span className="metric-value">{run.pagesChanged}</span>
        </div>
        <div className="metric-box">
          <span className="muted">Errors</span>
          <span className="metric-value">{run.pagesErrored}</span>
        </div>
      </div>

      {error ? <span style={{ color: "var(--danger)" }}>{error}</span> : null}
    </div>
  );
}
