import type { JobStatus, RunStatus } from "@/types/domain";

export type ActiveJobStatus = Extract<JobStatus, "pending" | "running">;

export type SharedRunRecord = {
  status?: RunStatus;
  summaryMetrics?: Record<string, unknown>;
} & Record<string, unknown>;

export interface SharedSiteRunSnapshot {
  run: SharedRunRecord | null;
  hasActiveJob: boolean;
  activeJobStatus: ActiveJobStatus | null;
  error: string | null;
}

export interface SiteRunsResponseBody {
  items?: unknown[];
  isJobRunning?: boolean;
  hasActiveJob?: boolean;
  activeJobStatus?: ActiveJobStatus | null;
}

export interface InitialSiteRunSnapshotOptions {
  initialRun?: unknown | null;
  initialHasActiveJob?: boolean;
  initialActiveJobStatus?: ActiveJobStatus | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function extractRunStatus(run: unknown): RunStatus | null {
  if (!isRecord(run) || typeof run.status !== "string") {
    return null;
  }

  if (run.status === "running" || run.status === "succeeded" || run.status === "failed" || run.status === "cancelled") {
    return run.status;
  }

  return null;
}

export function extractActiveJobStatus(value: unknown): ActiveJobStatus | null {
  return value === "pending" || value === "running" ? value : null;
}

export function mergeRunRecords(existing: unknown | null | undefined, incoming: unknown | null | undefined): SharedRunRecord | null {
  if (incoming === null) {
    return null;
  }

  if (!isRecord(incoming)) {
    return null;
  }

  if (!isRecord(existing)) {
    return incoming as SharedRunRecord;
  }

  const merged: Record<string, unknown> = {
    ...existing,
    ...incoming
  };

  const existingSummaryMetrics = isRecord(existing.summaryMetrics) ? existing.summaryMetrics : undefined;
  const incomingSummaryMetrics = isRecord(incoming.summaryMetrics) ? incoming.summaryMetrics : undefined;

  if (existingSummaryMetrics || incomingSummaryMetrics) {
    merged.summaryMetrics = {
      ...(existingSummaryMetrics ?? {}),
      ...(incomingSummaryMetrics ?? {})
    };
  }

  return merged as SharedRunRecord;
}

export function shouldPollSiteRun(snapshot: Pick<SharedSiteRunSnapshot, "run" | "hasActiveJob" | "activeJobStatus">): boolean {
  return snapshot.hasActiveJob || snapshot.activeJobStatus !== null || extractRunStatus(snapshot.run) === "running";
}

export function createInitialSiteRunSnapshot({
  initialRun,
  initialHasActiveJob = false,
  initialActiveJobStatus = null
}: InitialSiteRunSnapshotOptions): SharedSiteRunSnapshot {
  const activeJobStatus = extractActiveJobStatus(initialActiveJobStatus);
  const run = initialRun === undefined ? null : mergeRunRecords(null, initialRun);
  const hasActiveJob = initialHasActiveJob || activeJobStatus !== null || extractRunStatus(run) === "running";

  return {
    run,
    hasActiveJob,
    activeJobStatus,
    error: null
  };
}

export function mergeSiteRunSnapshot(
  previous: SharedSiteRunSnapshot,
  next: InitialSiteRunSnapshotOptions & { error?: string | null }
): SharedSiteRunSnapshot {
  const activeJobStatus = extractActiveJobStatus(next.initialActiveJobStatus);
  const run = next.initialRun === undefined ? previous.run : mergeRunRecords(previous.run, next.initialRun);
  const hasActiveJob = Boolean(next.initialHasActiveJob || activeJobStatus || extractRunStatus(run) === "running");

  return {
    run,
    hasActiveJob,
    activeJobStatus,
    error: next.error ?? previous.error
  };
}

export function createSiteRunSnapshotFromResponse(
  previous: SharedSiteRunSnapshot,
  body: SiteRunsResponseBody
): SharedSiteRunSnapshot {
  const latestRun = body.items?.[0] ?? null;
  const activeJobStatus = extractActiveJobStatus(body.activeJobStatus ?? (body.isJobRunning ? "running" : null));
  const hasActiveJob =
    typeof body.hasActiveJob === "boolean"
      ? body.hasActiveJob
      : typeof body.isJobRunning === "boolean"
        ? body.isJobRunning
        : activeJobStatus !== null || extractRunStatus(latestRun) === "running";

  return mergeSiteRunSnapshot(previous, {
    initialRun: latestRun,
    initialHasActiveJob: hasActiveJob,
    initialActiveJobStatus: activeJobStatus,
    error: null
  });
}
