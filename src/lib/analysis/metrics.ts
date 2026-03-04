import { DEFAULT_COMPETITOR_IDS, DEFAULT_TECHS, PRIMARY_TECH_ID } from "@/lib/constants";
import type { MentionCounts, PageClassification, RunSummaryMetrics } from "@/types/domain";

export interface PageMetricInput {
  mentionCounts: MentionCounts;
  classification: PageClassification;
  competitorOnly: boolean;
  ruleMatches: string[];
}

interface SummaryOptions {
  totalPages: number;
}

export function createEmptyRunSummary(): RunSummaryMetrics {
  const competitorMentionsByTech: MentionCounts = {};
  for (const competitorId of DEFAULT_COMPETITOR_IDS) {
    competitorMentionsByTech[competitorId] = 0;
  }

  const pagesWithTech: MentionCounts = {};
  for (const tech of DEFAULT_TECHS) {
    pagesWithTech[tech.id] = 0;
  }

  return {
    totalPages: 0,
    totalRelevantPages: 0,
    relevantPageRate: 0,
    mongoMentions: 0,
    competitorMentionsByTech,
    competitorMentionsTotal: 0,
    pagesExclusive: 0,
    pagesComparative: 0,
    pagesAbsent: 0,
    pagesCompetitorOnly: 0,
    coverageRate: 0,
    matchDetails: {
      pagesWithTech,
      ruleMatches: {}
    }
  };
}

export function summarizeRunFromPages(pages: PageMetricInput[], options: SummaryOptions): RunSummaryMetrics {
  const summary = createEmptyRunSummary();
  summary.totalPages = options.totalPages;
  summary.totalRelevantPages = pages.length;

  for (const page of pages) {
    summary.mongoMentions += page.mentionCounts[PRIMARY_TECH_ID] ?? 0;

    for (const competitorId of DEFAULT_COMPETITOR_IDS) {
      const count = page.mentionCounts[competitorId] ?? 0;
      summary.competitorMentionsByTech[competitorId] += count;
      summary.competitorMentionsTotal += count;
    }

    if (page.classification === "exclusive") {
      summary.pagesExclusive += 1;
    } else if (page.classification === "comparative") {
      summary.pagesComparative += 1;
    } else {
      summary.pagesAbsent += 1;
    }

    if (page.competitorOnly) {
      summary.pagesCompetitorOnly += 1;
    }

    for (const [techId, count] of Object.entries(page.mentionCounts)) {
      if (count > 0) {
        summary.matchDetails.pagesWithTech[techId] = (summary.matchDetails.pagesWithTech[techId] ?? 0) + 1;
      }
    }

    for (const ruleMatch of page.ruleMatches) {
      summary.matchDetails.ruleMatches[ruleMatch] = (summary.matchDetails.ruleMatches[ruleMatch] ?? 0) + 1;
    }
  }

  const totalRelevantPages = pages.length;
  if (totalRelevantPages > 0) {
    summary.coverageRate = (summary.pagesExclusive + summary.pagesComparative) / totalRelevantPages;
  }

  if (options.totalPages > 0) {
    summary.relevantPageRate = totalRelevantPages / options.totalPages;
  }

  return summary;
}
