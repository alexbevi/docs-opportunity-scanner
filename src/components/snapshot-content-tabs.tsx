"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface SnapshotContentTabsProps {
  markdown: string;
}

type SnapshotTab = "markdown" | "preview";

export function SnapshotContentTabs({ markdown }: SnapshotContentTabsProps) {
  const [activeTab, setActiveTab] = useState<SnapshotTab>("markdown");

  return (
    <div className="snapshot-tabs">
      <div className="snapshot-tab-list" role="tablist" aria-label="Snapshot content">
        <button
          type="button"
          role="tab"
          id="snapshot-tab-markdown"
          className="snapshot-tab"
          aria-selected={activeTab === "markdown"}
          aria-controls="snapshot-panel-markdown"
          onClick={() => setActiveTab("markdown")}
        >
          Markdown
        </button>
        <button
          type="button"
          role="tab"
          id="snapshot-tab-preview"
          className="snapshot-tab"
          aria-selected={activeTab === "preview"}
          aria-controls="snapshot-panel-preview"
          onClick={() => setActiveTab("preview")}
        >
          HTML Preview
        </button>
      </div>

      {activeTab === "markdown" ? (
        <div
          role="tabpanel"
          id="snapshot-panel-markdown"
          aria-labelledby="snapshot-tab-markdown"
          className="snapshot-tab-panel"
        >
          <pre>{markdown}</pre>
        </div>
      ) : (
        <div
          role="tabpanel"
          id="snapshot-panel-preview"
          aria-labelledby="snapshot-tab-preview"
          className="snapshot-tab-panel markdown-preview"
        >
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
        </div>
      )}
    </div>
  );
}
