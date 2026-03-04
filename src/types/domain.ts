import { ObjectId } from "mongodb";

export type RobotsPolicy = "respect" | "ignore";
export type SiteStatus = "active" | "paused";
export type JobTrigger = "manual" | "scheduled";
export type JobStatus = "pending" | "running" | "succeeded" | "failed" | "cancelled";
export type RunStatus = "running" | "succeeded" | "failed" | "cancelled";
export type AlertStatus = "open" | "acknowledged";
export type AlertType = "new_competitor" | "mongo_drop" | "structure_shift";
export type AlertSeverity = "low" | "medium" | "high";
export type PageClassification = "exclusive" | "comparative" | "absent";

export type MentionCounts = Record<string, number>;

export interface Site {
  _id?: ObjectId;
  name: string;
  baseUrl: string;
  normalizedRoot: string;
  normalizedHost?: string;
  status: SiteStatus;
  robotsPolicy: RobotsPolicy;
  scheduleCron?: string | null;
  maxPages: number;
  maxRunMinutes: number;
  languageScope: "en";
  createdAt: Date;
  updatedAt: Date;
  lastRunAt?: Date | null;
}

export type RuleScope = "global" | "site";

export interface RuleExpressionConfig {
  id: string;
  name: string;
  expression: string;
  description?: string;
}

export interface Ruleset {
  _id?: ObjectId;
  scope: RuleScope;
  siteId?: ObjectId;
  primaryTech: string;
  competitors: string[];
  expressionRules: RuleExpressionConfig[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ScanJob {
  _id?: ObjectId;
  siteId: ObjectId;
  trigger: JobTrigger;
  status: JobStatus;
  cancelRequestedAt?: Date | null;
  scheduledAt: Date;
  createdAt: Date;
  updatedAt: Date;
  startedAt?: Date | null;
  finishedAt?: Date | null;
  error?: string | null;
}

export interface RunSummaryMetrics {
  totalPages: number;
  totalRelevantPages: number;
  relevantPageRate: number;
  mongoMentions: number;
  competitorMentionsByTech: MentionCounts;
  competitorMentionsTotal: number;
  pagesExclusive: number;
  pagesComparative: number;
  pagesAbsent: number;
  pagesCompetitorOnly: number;
  coverageRate: number;
  matchDetails: {
    pagesWithTech: MentionCounts;
    ruleMatches: Record<string, number>;
  };
}

export interface ScanRun {
  _id?: ObjectId;
  siteId: ObjectId;
  jobId: ObjectId;
  startedAt: Date;
  finishedAt?: Date | null;
  status: RunStatus;
  pagesDiscovered: number;
  pagesFetched: number;
  pagesProcessed: number;
  pagesRelevant: number;
  pagesChanged: number;
  pagesErrored: number;
  pathPrefixes: string[];
  summaryMetrics: RunSummaryMetrics;
}

export interface SnapshotExcerpt {
  techId: string;
  snippet: string;
  score: number;
}

export interface SnapshotDiff {
  changed: boolean;
  addedLines: number;
  removedLines: number;
  mentionDelta: MentionCounts;
}

export interface PageSnapshot {
  _id?: ObjectId;
  siteId: ObjectId;
  runId: ObjectId;
  url: string;
  canonicalUrl: string;
  urlHash: string;
  title: string;
  httpStatus: number;
  fetchedAt: Date;
  contentHash: string;
  markdown: string;
  language: string;
  mentionCounts: MentionCounts;
  classification: PageClassification;
  competitorOnly: boolean;
  expressionMatches?: string[];
  excerpts: SnapshotExcerpt[];
  diff: SnapshotDiff;
}

export interface Alert {
  _id?: ObjectId;
  siteId: ObjectId;
  runId: ObjectId;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  details: string;
  pageUrls: string[];
  status: AlertStatus;
  createdAt: Date;
  acknowledgedAt?: Date | null;
}

export interface DailyMetrics {
  _id?: ObjectId;
  siteId: ObjectId;
  date: string;
  runCount: number;
  totalPages: number;
  totalRelevantPages: number;
  mongoMentions: number;
  competitorMentionsByTech: MentionCounts;
  classCounts: {
    exclusive: number;
    comparative: number;
    absent: number;
    competitorOnly: number;
  };
  coverageRate: number;
  competitiveGapPages: number;
}
