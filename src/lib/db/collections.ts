import { Collection } from "mongodb";

import { getDb } from "@/lib/db/client";
import type {
  Alert,
  DailyMetrics,
  PageSnapshot,
  Ruleset,
  ScanJob,
  ScanRun,
  Site
} from "@/types/domain";

export async function getSitesCollection(): Promise<Collection<Site>> {
  return (await getDb()).collection<Site>("sites");
}

export async function getRulesetsCollection(): Promise<Collection<Ruleset>> {
  return (await getDb()).collection<Ruleset>("rulesets");
}

export async function getScanJobsCollection(): Promise<Collection<ScanJob>> {
  return (await getDb()).collection<ScanJob>("scanJobs");
}

export async function getScanRunsCollection(): Promise<Collection<ScanRun>> {
  return (await getDb()).collection<ScanRun>("scanRuns");
}

export async function getPageSnapshotsCollection(): Promise<Collection<PageSnapshot>> {
  return (await getDb()).collection<PageSnapshot>("pageSnapshots");
}

export async function getAlertsCollection(): Promise<Collection<Alert>> {
  return (await getDb()).collection<Alert>("alerts");
}

export async function getDailyMetricsCollection(): Promise<Collection<DailyMetrics>> {
  return (await getDb()).collection<DailyMetrics>("dailyMetrics");
}
