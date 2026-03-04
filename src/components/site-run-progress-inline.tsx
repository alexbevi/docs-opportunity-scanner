"use client";

import { useEffect, useMemo, useState } from "react";
import { Size as ProgressSize, Variant as ProgressVariant } from "@leafygreen-ui/progress-bar";

import { LgProgressBar } from "@/components/leafygreen-compat";
import { StatusBadge } from "@/components/status-badge";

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

type ActiveJobStatus = "pending" | "running";

interface RunsResponse {
  items?: InlineRunData[];
  activeJobStatus?: ActiveJobStatus | null;
}

function pct(processed: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round((processed / total) * 100)));
}

export function SiteRunProgressInline({
  siteId,
  initialRun,
  initialActiveJobStatus = null
}: {
  siteId: string;
  initialRun?: InlineRunData | null;
  initialActiveJobStatus?: ActiveJobStatus | null;
}) {
  const [run, setRun] = useState<InlineRunData | null>(initialRun ?? null);
  const [activeJobStatus, setActiveJobStatus] = useState<ActiveJobStatus | null>(initialActiveJobStatus);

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
        setActiveJobStatus(
          body.activeJobStatus === "pending" || body.activeJobStatus === "running" ? body.activeJobStatus : null
        );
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
    if (activeJobStatus) {
      return (
        <div className="inline-progress">
          <div className="inline-progress-head">
            <StatusBadge value={activeJobStatus} context="run" />
          </div>
          <div className="muted inline-progress-meta">
            {activeJobStatus === "pending" ? "Scan queued" : "Scan starting"}
          </div>
        </div>
      );
    }

    return <span className="muted">No run</span>;
  }

  const totalPages = run.summaryMetrics?.totalPages ?? run.pagesDiscovered;
  const relevantPages = run.summaryMetrics?.totalRelevantPages ?? run.pagesRelevant;
  const progressVariant =
    run.status === "failed" || run.status === "cancelled"
      ? ProgressVariant.Error
      : run.status === "succeeded"
        ? ProgressVariant.Success
        : ProgressVariant.Info;

  return (
    <div className="inline-progress">
      <div className="inline-progress-head">
        <StatusBadge value={run.status} context="run" />
        <span className="muted inline-progress-pct">{progressPct}%</span>
      </div>
      <LgProgressBar
        aria-label="Site scan progress"
        size={ProgressSize.Small}
        value={progressPct}
        maxValue={100}
        variant={progressVariant}
      />
      <div className="muted inline-progress-meta">
        {run.pagesProcessed}/{run.pagesDiscovered} processed · {relevantPages}/{totalPages} relevant
      </div>
    </div>
  );
}
