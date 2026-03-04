"use client";

import { useMemo, useState } from "react";

import { SnapshotContentTabs } from "@/components/snapshot-content-tabs";
import { UiCard } from "@/components/ui-card";

interface MentionRow {
  techId: string;
  count: number;
  delta: number;
}

interface SnapshotMentionViewerProps {
  markdown: string;
  mentionRows: MentionRow[];
  techAliases: Record<string, string[]>;
}

export function SnapshotMentionViewer({ markdown, mentionRows, techAliases }: SnapshotMentionViewerProps) {
  const [selectedTechId, setSelectedTechId] = useState<string | null>(null);

  const highlightTerms = useMemo(() => {
    if (!selectedTechId) {
      return [];
    }

    const aliases = techAliases[selectedTechId] ?? [];
    if (aliases.length > 0) {
      return aliases;
    }

    return [selectedTechId];
  }, [selectedTechId, techAliases]);

  return (
    <>
      <UiCard as="section">
        <h2 className="card-title">Mention Counts</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Technology</th>
                <th>Count</th>
                <th>Delta vs Previous</th>
              </tr>
            </thead>
            <tbody>
              {mentionRows.map((row) => (
                <tr key={row.techId}>
                  <td>{row.techId}</td>
                  <td>
                    {row.count > 0 ? (
                      <button
                        type="button"
                        className={`mention-count-button${selectedTechId === row.techId ? " active" : ""}`}
                        aria-pressed={selectedTechId === row.techId}
                        onClick={() => {
                          setSelectedTechId((current) => (current === row.techId ? null : row.techId));
                        }}
                      >
                        {row.count}
                      </button>
                    ) : (
                      row.count
                    )}
                  </td>
                  <td>{row.delta}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted mention-highlight-status">
          {selectedTechId
            ? `Highlighting ${selectedTechId} mentions. Click the count again to clear.`
            : "Click a mention count above to highlight matches in Markdown and HTML preview."}
        </p>
      </UiCard>

      <UiCard as="section">
        <h2 className="card-title">Snapshot Content</h2>
        <SnapshotContentTabs markdown={markdown} highlightTerms={highlightTerms} highlightedTechId={selectedTechId} />
      </UiCard>
    </>
  );
}
