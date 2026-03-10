"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";

import {
  createInitialSiteRunSnapshot,
  createSiteRunSnapshotFromResponse,
  mergeSiteRunSnapshot,
  shouldPollSiteRun,
  type ActiveJobStatus,
  type InitialSiteRunSnapshotOptions,
  type SharedSiteRunSnapshot,
  type SiteRunsResponseBody
} from "@/lib/site-run-polling";

interface UseSiteRunStateOptions<TRun extends object> {
  siteId: string;
  initialRun?: TRun | null;
  initialHasActiveJob?: boolean;
  initialActiveJobStatus?: ActiveJobStatus | null;
  pollIntervalMs?: number;
}

interface SiteRunStore {
  snapshot: SharedSiteRunSnapshot;
  listeners: Set<() => void>;
  timerId: ReturnType<typeof window.setTimeout> | null;
  inFlight: boolean;
  pollIntervalMs: number;
}

const DEFAULT_POLL_INTERVAL_MS = 2500;
const siteRunStores = new Map<string, SiteRunStore>();

function notifyStore(store: SiteRunStore): void {
  for (const listener of store.listeners) {
    listener();
  }
}

function clearStoreTimer(store: SiteRunStore): void {
  if (store.timerId !== null) {
    window.clearTimeout(store.timerId);
    store.timerId = null;
  }
}

function getStore(siteId: string, initialSnapshot: SharedSiteRunSnapshot, pollIntervalMs: number): SiteRunStore {
  const existing = siteRunStores.get(siteId);
  if (existing) {
    existing.pollIntervalMs = pollIntervalMs;
    return existing;
  }

  const store: SiteRunStore = {
    snapshot: initialSnapshot,
    listeners: new Set(),
    timerId: null,
    inFlight: false,
    pollIntervalMs
  };

  siteRunStores.set(siteId, store);
  return store;
}

async function pollStore(siteId: string, store: SiteRunStore): Promise<void> {
  if (store.inFlight || store.listeners.size === 0 || !shouldPollSiteRun(store.snapshot)) {
    return;
  }

  store.inFlight = true;

  try {
    const response = await fetch(`/api/sites/${siteId}/runs?limit=1`, { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Failed to load latest run");
    }

    const body = (await response.json()) as SiteRunsResponseBody;
    store.snapshot = createSiteRunSnapshotFromResponse(store.snapshot, body);
    notifyStore(store);
  } catch (error) {
    store.snapshot = {
      ...store.snapshot,
      error: error instanceof Error ? error.message : "Failed to load latest run"
    };
    notifyStore(store);
  } finally {
    store.inFlight = false;
    ensureStorePolling(siteId, store);

    if (store.listeners.size === 0 && !store.inFlight) {
      siteRunStores.delete(siteId);
    }
  }
}

function ensureStorePolling(siteId: string, store: SiteRunStore, immediate = false): void {
  if (store.listeners.size === 0 || !shouldPollSiteRun(store.snapshot)) {
    clearStoreTimer(store);
    return;
  }

  if (store.inFlight) {
    return;
  }

  if (store.timerId !== null) {
    if (!immediate) {
      return;
    }

    clearStoreTimer(store);
  }

  store.timerId = window.setTimeout(() => {
    store.timerId = null;
    void pollStore(siteId, store);
  }, immediate ? 0 : store.pollIntervalMs);
}

function primeStore(siteId: string, initialOptions: InitialSiteRunSnapshotOptions, pollIntervalMs: number): SharedSiteRunSnapshot {
  const initialSnapshot = createInitialSiteRunSnapshot(initialOptions);
  const store = getStore(siteId, initialSnapshot, pollIntervalMs);
  const wasPolling = shouldPollSiteRun(store.snapshot);

  store.snapshot = mergeSiteRunSnapshot(store.snapshot, {
    initialRun: initialOptions.initialRun,
    initialHasActiveJob: initialOptions.initialHasActiveJob,
    initialActiveJobStatus: initialOptions.initialActiveJobStatus,
    error: store.snapshot.error
  });

  notifyStore(store);

  if (!wasPolling && shouldPollSiteRun(store.snapshot)) {
    ensureStorePolling(siteId, store, true);
  }

  return store.snapshot;
}

function subscribeToStore(
  siteId: string,
  initialSnapshot: SharedSiteRunSnapshot,
  pollIntervalMs: number,
  listener: () => void
): () => void {
  const store = getStore(siteId, initialSnapshot, pollIntervalMs);
  store.listeners.add(listener);
  ensureStorePolling(siteId, store, true);

  return () => {
    store.listeners.delete(listener);

    if (store.listeners.size === 0) {
      clearStoreTimer(store);

      if (!store.inFlight) {
        siteRunStores.delete(siteId);
      }
    }
  };
}

export function useSiteRunState<TRun extends object>({
  siteId,
  initialRun,
  initialHasActiveJob = false,
  initialActiveJobStatus = null,
  pollIntervalMs = DEFAULT_POLL_INTERVAL_MS
}: UseSiteRunStateOptions<TRun>): {
  run: TRun | null;
  hasActiveJob: boolean;
  activeJobStatus: ActiveJobStatus | null;
  error: string | null;
} {
  const initialOptions = useMemo(
    () => ({
      initialRun,
      initialHasActiveJob,
      initialActiveJobStatus
    }),
    [initialActiveJobStatus, initialHasActiveJob, initialRun]
  );
  const initialSnapshot = createInitialSiteRunSnapshot(initialOptions);

  const snapshot = useSyncExternalStore(
    (listener) => subscribeToStore(siteId, initialSnapshot, pollIntervalMs, listener),
    () => siteRunStores.get(siteId)?.snapshot ?? initialSnapshot,
    () => initialSnapshot
  );

  useEffect(() => {
    primeStore(siteId, initialOptions, pollIntervalMs);
  }, [initialOptions, pollIntervalMs, siteId]);

  return {
    run: snapshot.run as TRun | null,
    hasActiveJob: snapshot.hasActiveJob,
    activeJobStatus: snapshot.activeJobStatus,
    error: snapshot.error
  };
}
