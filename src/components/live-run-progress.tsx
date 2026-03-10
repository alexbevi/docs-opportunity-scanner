"use client";

import { useMemo } from "react";
import { Variant as BannerVariant } from "@leafygreen-ui/banner";
import { Variant as ProgressVariant } from "@leafygreen-ui/progress-bar";

import { LgBanner, LgCard, LgH2, LgProgressBar } from "@/components/leafygreen-compat";
import { StatusBadge } from "@/components/status-badge";
import { useSiteRunState } from "@/components/use-site-run-state";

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

function formatUtcTimestamp(value: string | Date | null | undefined): string {
  if (!value) {
    return "Unknown";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Unknown";
  }

  const iso = date.toISOString();
  return `${iso.slice(0, 19).replace("T", " ")} UTC`;
}

export function LiveRunProgress({
  siteId,
  initialRun,
  initialHasActiveJob = false
}: {
  siteId: string;
  initialRun?: RunProgressData | null;
  initialHasActiveJob?: boolean;
}) {
  const { run, error } = useSiteRunState<RunProgressData>({
    siteId,
    initialRun,
    initialHasActiveJob
  });

  const progressPct = useMemo(() => {
    if (!run) {
      return 0;
    }
    return toPercent(run.pagesProcessed, run.pagesDiscovered);
  }, [run]);

  if (!run) {
    return (
      <LgCard as="section" className="lg-card">
        <LgH2 className="card-title">Live Scrape Progress</LgH2>
        <p className="muted" style={{ margin: 0 }}>
          No run has started yet.
        </p>
      </LgCard>
    );
  }

  const progressVariant =
    run.status === "failed" || run.status === "cancelled"
      ? ProgressVariant.Error
      : run.status === "succeeded"
        ? ProgressVariant.Success
        : ProgressVariant.Info;

  return (
    <LgCard as="section" className="lg-card grid" style={{ gap: 8 }}>
      <LgH2 className="card-title">Live Scrape Progress</LgH2>

      <div className="status-row">
        <StatusBadge value={run.status} context="run" />
        <span className="muted">Started: {formatUtcTimestamp(run.startedAt)}</span>
        {run.finishedAt ? <span className="muted">Finished: {formatUtcTimestamp(run.finishedAt)}</span> : null}
      </div>

      <LgProgressBar
        aria-label="Live scrape progress"
        value={progressPct}
        maxValue={100}
        formatValue="percentage"
        variant={progressVariant}
      />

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

      {error ? <LgBanner variant={BannerVariant.Danger}>{error}</LgBanner> : null}
    </LgCard>
  );
}
