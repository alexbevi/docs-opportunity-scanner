"use client";

import { useMemo } from "react";

import { useSiteRunState } from "@/components/use-site-run-state";

interface SummaryMetrics {
  totalPages: number;
  totalRelevantPages: number;
  pagesCompetitorOnly: number;
}

interface RunSummaryData {
  pagesDiscovered: number;
  pagesRelevant: number;
  summaryMetrics?: SummaryMetrics;
}

function toCounts(run: RunSummaryData | null): {
  totalPages: number;
  relevantPages: number;
  competitorOnlyPages: number;
} {
  return {
    totalPages: run?.summaryMetrics?.totalPages ?? run?.pagesDiscovered ?? 0,
    relevantPages: run?.summaryMetrics?.totalRelevantPages ?? run?.pagesRelevant ?? 0,
    competitorOnlyPages: run?.summaryMetrics?.pagesCompetitorOnly ?? 0
  };
}

export function SiteLiveRunKeyMetrics({
  siteId,
  initialRun,
  initialHasActiveJob = false
}: {
  siteId: string;
  initialRun?: RunSummaryData | null;
  initialHasActiveJob?: boolean;
}) {
  const { run } = useSiteRunState<RunSummaryData>({
    siteId,
    initialRun,
    initialHasActiveJob
  });

  const counts = useMemo(() => toCounts(run), [run]);

  return (
    <>
      <div className="metric-box">
        <span className="muted">Competitor-Only Pages</span>
        <span className="metric-value">{counts.competitorOnlyPages}</span>
      </div>
      <div className="metric-box">
        <span className="muted">Total Pages</span>
        <span className="metric-value">{counts.totalPages}</span>
      </div>
      <div className="metric-box">
        <span className="muted">Relevant Pages</span>
        <span className="metric-value">{counts.relevantPages}</span>
      </div>
    </>
  );
}
