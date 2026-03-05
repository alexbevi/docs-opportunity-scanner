"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface SnapshotContentTabsProps {
  markdown: string;
  highlightTerms?: string[];
  highlightedTechId?: string | null;
  initialTab?: SnapshotTab;
}

type SnapshotTab = "markdown" | "preview";

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildHighlightRegex(terms: string[]): RegExp | null {
  const normalized = Array.from(
    new Set(
      terms
        .map((term) => term.trim().toLowerCase())
        .filter((term) => term.length > 0)
    )
  );

  if (normalized.length === 0) {
    return null;
  }

  const parts = normalized
    .sort((a, b) => b.length - a.length)
    .map((term) => escapeRegex(term).replace(/\s+/g, "\\s+"));

  return new RegExp(`\\b(?:${parts.join("|")})\\b`, "gi");
}

function normalizeHighlightKey(terms: string[]): string {
  const normalized = Array.from(
    new Set(
      terms
        .map((term) => term.trim().toLowerCase())
        .filter((term) => term.length > 0)
    )
  );

  return normalized.sort().join("|");
}

function clearHighlights(container: HTMLElement): void {
  const highlighted = container.querySelectorAll("mark.mention-highlight");
  for (const node of highlighted) {
    const textNode = document.createTextNode(node.textContent ?? "");
    node.replaceWith(textNode);
  }
  container.normalize();
}

function collectTextNodes(container: HTMLElement): Text[] {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      const parent = node.parentElement;
      if (!parent) {
        return NodeFilter.FILTER_REJECT;
      }

      if (parent.closest("mark.mention-highlight")) {
        return NodeFilter.FILTER_REJECT;
      }

      if (["SCRIPT", "STYLE", "NOSCRIPT"].includes(parent.tagName)) {
        return NodeFilter.FILTER_REJECT;
      }

      const value = node.nodeValue ?? "";
      if (value.trim().length === 0) {
        return NodeFilter.FILTER_SKIP;
      }

      return NodeFilter.FILTER_ACCEPT;
    }
  });

  const nodes: Text[] = [];
  let current = walker.nextNode();
  while (current) {
    nodes.push(current as Text);
    current = walker.nextNode();
  }

  return nodes;
}

function applyHighlights(container: HTMLElement, regex: RegExp): void {
  const textNodes = collectTextNodes(container);

  for (const textNode of textNodes) {
    const value = textNode.nodeValue ?? "";
    regex.lastIndex = 0;

    const matches = [...value.matchAll(regex)];
    if (matches.length === 0) {
      continue;
    }

    const fragment = document.createDocumentFragment();
    let cursor = 0;

    for (const match of matches) {
      const index = match.index ?? -1;
      if (index < 0) {
        continue;
      }

      if (index > cursor) {
        fragment.appendChild(document.createTextNode(value.slice(cursor, index)));
      }

      const mark = document.createElement("mark");
      mark.className = "mention-highlight";
      mark.textContent = match[0];
      fragment.appendChild(mark);

      cursor = index + match[0].length;
    }

    if (cursor < value.length) {
      fragment.appendChild(document.createTextNode(value.slice(cursor)));
    }

    textNode.replaceWith(fragment);
  }
}

function findNavigationTarget(mark: HTMLElement): HTMLElement {
  const block = mark.closest("p, li, blockquote, td, th, h1, h2, h3, h4, h5, h6");
  if (block instanceof HTMLElement) {
    return block;
  }

  return mark;
}

export function SnapshotContentTabs({
  markdown,
  highlightTerms = [],
  highlightedTechId = null,
  initialTab = "markdown"
}: SnapshotContentTabsProps) {
  const [activeTab, setActiveTab] = useState<SnapshotTab>(initialTab);
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [isNavigatorDismissed, setIsNavigatorDismissed] = useState(false);
  const markdownRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const matchesRef = useRef<HTMLElement[]>([]);

  const highlightRegex = useMemo(() => buildHighlightRegex(highlightTerms), [highlightTerms]);
  const highlightKey = useMemo(() => normalizeHighlightKey(highlightTerms), [highlightTerms]);
  const matchCount = useMemo(() => {
    if (!highlightRegex) {
      return 0;
    }

    const countingRegex = new RegExp(highlightRegex.source, highlightRegex.flags);
    return [...markdown.matchAll(countingRegex)].length;
  }, [highlightRegex, markdown]);

  const normalizedMatchIndex =
    matchCount > 0 ? ((activeMatchIndex % matchCount) + matchCount) % matchCount : -1;
  const matchDisplayIndex = normalizedMatchIndex >= 0 ? normalizedMatchIndex + 1 : 0;
  const pipCount = matchCount > 0 ? Math.min(matchCount, 12) : 0;
  const activePipIndex =
    pipCount > 0 && normalizedMatchIndex >= 0 && matchCount > 1
      ? Math.round((normalizedMatchIndex / (matchCount - 1)) * (pipCount - 1))
      : 0;

  const showNavigator = Boolean(highlightedTechId) && matchCount > 0 && !isNavigatorDismissed;

  useEffect(() => {
    const activePanel = activeTab === "markdown" ? markdownRef.current : previewRef.current;
    if (!activePanel) {
      return;
    }

    clearHighlights(activePanel);
    matchesRef.current = [];

    if (!highlightRegex) {
      return;
    }

    applyHighlights(activePanel, highlightRegex);
    matchesRef.current = Array.from(activePanel.querySelectorAll<HTMLElement>("mark.mention-highlight"));
  }, [activeTab, highlightRegex, markdown]);

  useEffect(() => {
    const activePanel = activeTab === "markdown" ? markdownRef.current : previewRef.current;
    const matches = activePanel ? Array.from(activePanel.querySelectorAll<HTMLElement>("mark.mention-highlight")) : [];
    matchesRef.current = matches;

    if (matches.length === 0) {
      return;
    }

    const resolvedIndex = ((activeMatchIndex % matches.length) + matches.length) % matches.length;

    for (const [index, mark] of matches.entries()) {
      mark.classList.toggle("mention-highlight-current", index === resolvedIndex);
    }

    const target = findNavigationTarget(matches[resolvedIndex]);
    target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
  }, [activeMatchIndex, activeTab, highlightKey, markdown]);

  function navigateBy(step: 1 | -1): void {
    const activePanel = activeTab === "markdown" ? markdownRef.current : previewRef.current;
    const matches = activePanel ? Array.from(activePanel.querySelectorAll<HTMLElement>("mark.mention-highlight")) : [];

    if (matches.length > 0) {
      matchesRef.current = matches;
      const total = matches.length;
      setActiveMatchIndex((current) => {
        const start = ((current % total) + total) % total;
        return (start + step + total) % total;
      });
      return;
    }

    if (matchCount > 1) {
      setActiveMatchIndex((current) => {
        const start = ((current % matchCount) + matchCount) % matchCount;
        return (start + step + matchCount) % matchCount;
      });
    }
  }

  return (
    <div className="snapshot-tabs">
      {highlightedTechId && isNavigatorDismissed ? (
        <button
          type="button"
          className="mention-floating-reopen"
          onClick={() => setIsNavigatorDismissed(false)}
        >
          Show mention navigator
        </button>
      ) : null}

      {showNavigator ? (
        <aside className="mention-floating-nav" role="region" aria-label="Mention navigation">
          <div className="mention-floating-nav-header">
            <p className="mention-floating-nav-title">
              Navigating <strong>{highlightedTechId}</strong>
            </p>
            <button
              type="button"
              className="mention-floating-close"
              aria-label="Close mention navigator"
              onClick={() => setIsNavigatorDismissed(true)}
            >
              Close
            </button>
          </div>
          <p className="mention-floating-nav-count">
            Match <strong>{matchDisplayIndex}</strong> of <strong>{matchCount}</strong>
          </p>
          <div className="mention-floating-pips" aria-hidden="true">
            {Array.from({ length: pipCount }).map((_, index) => (
              <span
                key={index}
                className={`mention-floating-pip${index === activePipIndex ? " active" : ""}`}
              />
            ))}
          </div>
          <div className="mention-floating-nav-actions" role="group" aria-label="Mention match navigation">
            <button
              type="button"
              className="mention-floating-nav-button"
              onClick={() => navigateBy(-1)}
              disabled={matchCount < 2}
            >
              Previous
            </button>
            <button
              type="button"
              className="mention-floating-nav-button"
              onClick={() => navigateBy(1)}
              disabled={matchCount < 2}
            >
              Next
            </button>
          </div>
        </aside>
      ) : null}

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

      {highlightedTechId ? (
        <p className="muted mention-highlight-status">
          Highlighting <strong>{highlightedTechId}</strong> in this view.
          {matchCount > 0 ? " Use the floating navigator on the left to move between matches." : " No matches found in this view."}
        </p>
      ) : null}

      {activeTab === "markdown" ? (
        <div
          role="tabpanel"
          id="snapshot-panel-markdown"
          aria-labelledby="snapshot-tab-markdown"
          className="snapshot-tab-panel"
          ref={markdownRef}
        >
          <pre>{markdown}</pre>
        </div>
      ) : (
        <div
          role="tabpanel"
          id="snapshot-panel-preview"
          aria-labelledby="snapshot-tab-preview"
          className="snapshot-tab-panel markdown-preview"
          ref={previewRef}
        >
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
        </div>
      )}
    </div>
  );
}
