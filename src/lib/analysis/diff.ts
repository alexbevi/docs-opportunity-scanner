import { diffLines } from "diff";

import type { MentionCounts, SnapshotDiff } from "@/types/domain";

export function computeMentionDelta(
  previousCounts: MentionCounts,
  currentCounts: MentionCounts
): MentionCounts {
  const keys = new Set([...Object.keys(previousCounts), ...Object.keys(currentCounts)]);
  const delta: MentionCounts = {};

  for (const key of keys) {
    delta[key] = (currentCounts[key] ?? 0) - (previousCounts[key] ?? 0);
  }

  return delta;
}

export function computeSnapshotDiff(
  previousMarkdown: string | null,
  currentMarkdown: string,
  previousCounts: MentionCounts,
  currentCounts: MentionCounts
): SnapshotDiff {
  if (previousMarkdown === null) {
    return {
      changed: true,
      addedLines: currentMarkdown.split("\n").length,
      removedLines: 0,
      mentionDelta: computeMentionDelta(previousCounts, currentCounts)
    };
  }

  const patches = diffLines(previousMarkdown, currentMarkdown);
  let addedLines = 0;
  let removedLines = 0;

  for (const part of patches) {
    if (part.added) {
      addedLines += part.count ?? 0;
    }
    if (part.removed) {
      removedLines += part.count ?? 0;
    }
  }

  return {
    changed: addedLines > 0 || removedLines > 0,
    addedLines,
    removedLines,
    mentionDelta: computeMentionDelta(previousCounts, currentCounts)
  };
}
