"use client";

import { useMemo } from "react";
import { Size as ProgressSize, Variant as ProgressVariant } from "@leafygreen-ui/progress-bar";

import { LgProgressBar } from "@/components/leafygreen-compat";
import { StatusBadge } from "@/components/status-badge";
import { useSiteRunState } from "@/components/use-site-run-state";
import type { ActiveJobStatus } from "@/lib/site-run-polling";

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

export function SiteRunProgressInline({
  siteId,
  initialRun,
  initialHasActiveJob = false,
  initialActiveJobStatus = null
}: {
  siteId: string;
  initialRun?: InlineRunData | null;
  initialHasActiveJob?: boolean;
  initialActiveJobStatus?: ActiveJobStatus | null;
}) {
  const { run, activeJobStatus } = useSiteRunState<InlineRunData>({
    siteId,
    initialRun,
    initialHasActiveJob,
    initialActiveJobStatus
  });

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
