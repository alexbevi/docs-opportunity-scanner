"use client";

import { useEffect, useMemo, useState } from "react";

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

interface RunsResponse {
  items?: RunSummaryData[];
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
  initialRun
}: {
  siteId: string;
  initialRun?: RunSummaryData | null;
}) {
  const [run, setRun] = useState<RunSummaryData | null>(initialRun ?? null);

  useEffect(() => {
    let mounted = true;

    const poll = async () => {
      const response = await fetch(`/api/sites/${siteId}/runs?limit=1`, { cache: "no-store" });
      if (!response.ok) {
        return;
      }

      const body = (await response.json()) as RunsResponse;
      if (mounted) {
        setRun(body.items?.[0] ?? null);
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
