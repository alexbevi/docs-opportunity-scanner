"use client";

import { useEffect, useMemo, useState } from "react";

interface InlineRunData {
  status: "running" | "succeeded" | "failed" | "cancelled";
  pagesDiscovered: number;
  pagesProcessed: number;
  pagesRelevant: number;
  summaryMetrics?: {
    totalPages: number;
    totalRelevantPages: number;
  };
}

function pct(processed: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round((processed / total) * 100)));
}

export function SiteRunProgressInline({ siteId, initialRun }: { siteId: string; initialRun?: InlineRunData | null }) {
  const [run, setRun] = useState<InlineRunData | null>(initialRun ?? null);

  useEffect(() => {
    let mounted = true;

    const poll = async () => {
      const response = await fetch(`/api/sites/${siteId}/runs?limit=1`, { cache: "no-store" });
      if (!response.ok) {
        return;
      }
      const body = (await response.json()) as { items?: InlineRunData[] };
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

  const progressPct = useMemo(() => {
    if (!run) {
      return 0;
    }
    return pct(run.pagesProcessed, run.pagesDiscovered);
  }, [run]);

  if (!run) {
    return <span className="muted">No run</span>;
  }

  const totalPages = run.summaryMetrics?.totalPages ?? run.pagesDiscovered;
  const relevantPages = run.summaryMetrics?.totalRelevantPages ?? run.pagesRelevant;

  return (
    <div style={{ minWidth: 180 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
        <span>{run.status}</span>
        <span>{progressPct}%</span>
      </div>
      <div className="progress-track" style={{ height: 8, marginTop: 4 }}>
        <div className="progress-fill" style={{ width: `${progressPct}%` }} />
      </div>
      <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
        {run.pagesProcessed}/{run.pagesDiscovered} processed · {relevantPages}/{totalPages} relevant
      </div>
    </div>
  );
}
