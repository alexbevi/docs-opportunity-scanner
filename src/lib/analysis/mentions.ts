import { DEFAULT_COMPETITOR_IDS, DEFAULT_TECHS, PRIMARY_TECH_ID } from "@/lib/constants";
import { escapeRegExp, normalizeWhitespace, summarizeSnippet } from "@/lib/utils/text";
import type { MentionCounts, SnapshotExcerpt } from "@/types/domain";

export interface MentionAnalysisResult {
  mentionCounts: MentionCounts;
  excerpts: SnapshotExcerpt[];
  mongoMentions: number;
  competitorMentionsTotal: number;
  matchedTerms: Set<string>;
}

function buildAliasPattern(alias: string): string {
  const escaped = escapeRegExp(alias.trim());
  return escaped.replace(/\\\s+/g, "\\s+");
}

function buildTechRegex(aliases: string[]): RegExp {
  const parts = aliases
    .filter((alias) => alias.trim().length > 0)
    .sort((a, b) => b.length - a.length)
    .map((alias) => buildAliasPattern(alias));
  const pattern = `\\b(?:${parts.join("|")})\\b`;
  return new RegExp(pattern, "gi");
}

function countMatches(text: string, regex: RegExp): { count: number; positions: number[] } {
  const localRegex = new RegExp(regex.source, regex.flags);
  let count = 0;
  const positions: number[] = [];

  for (const match of text.matchAll(localRegex)) {
    count += 1;
    positions.push(match.index ?? 0);
  }

  return { count, positions };
}

function extractSnippet(text: string, position: number, radius = 120): string {
  const start = Math.max(0, position - radius);
  const end = Math.min(text.length, position + radius);
  return summarizeSnippet(normalizeWhitespace(text.slice(start, end)), 240);
}

export function analyzeMentions(markdown: string): MentionAnalysisResult {
  const text = markdown;
  const mentionCounts: MentionCounts = {};
  const excerptCandidates: SnapshotExcerpt[] = [];
  const matchedTerms = new Set<string>();

  for (const tech of DEFAULT_TECHS) {
    const regex = buildTechRegex(tech.aliases);
    const { count, positions } = countMatches(text, regex);
    mentionCounts[tech.id] = count;

    if (count > 0) {
      matchedTerms.add(tech.id);
    }

    for (const position of positions.slice(0, 2)) {
      excerptCandidates.push({
        techId: tech.id,
        snippet: extractSnippet(text, position),
        score: 1
      });
    }
  }

  const excerpts = excerptCandidates
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item, index) => ({ ...item, score: 3 - index }));

  const mongoMentions = mentionCounts[PRIMARY_TECH_ID] ?? 0;
  const competitorMentionsTotal = DEFAULT_COMPETITOR_IDS.reduce(
    (sum, competitorId) => sum + (mentionCounts[competitorId] ?? 0),
    0
  );

  return {
    mentionCounts,
    excerpts,
    mongoMentions,
    competitorMentionsTotal,
    matchedTerms
  };
}

export function evaluateTermInText(markdown: string, term: string): boolean {
  const normalized = term.trim();
  if (!normalized) {
    return false;
  }

  const pattern = buildAliasPattern(normalized);
  const regex = new RegExp(`\\b${pattern}\\b`, "i");
  return regex.test(markdown);
}
