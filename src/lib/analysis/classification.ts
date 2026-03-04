import { DEFAULT_COMPETITOR_IDS, PRIMARY_TECH_ID } from "@/lib/constants";
import type { MentionCounts, PageClassification } from "@/types/domain";

export interface ClassificationResult {
  classification: PageClassification;
  competitorOnly: boolean;
}

export function classifyPage(mentionCounts: MentionCounts): ClassificationResult {
  const mongoMentions = mentionCounts[PRIMARY_TECH_ID] ?? 0;
  const competitorMentions = DEFAULT_COMPETITOR_IDS.reduce(
    (sum, competitorId) => sum + (mentionCounts[competitorId] ?? 0),
    0
  );

  if (mongoMentions > 0 && competitorMentions === 0) {
    return {
      classification: "exclusive",
      competitorOnly: false
    };
  }

  if (mongoMentions > 0 && competitorMentions > 0) {
    return {
      classification: "comparative",
      competitorOnly: false
    };
  }

  return {
    classification: "absent",
    competitorOnly: competitorMentions > 0
  };
}
