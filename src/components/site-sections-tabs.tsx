"use client";

import { useState } from "react";

type SiteSectionTab = "stats" | "match-details" | "rules" | "alerts";

interface SiteSectionsTabsProps {
  stats: React.ReactNode;
  matchDetails: React.ReactNode;
  rules: React.ReactNode;
  alerts: React.ReactNode;
}

export function SiteSectionsTabs({ stats, matchDetails, rules, alerts }: SiteSectionsTabsProps) {
  const [activeTab, setActiveTab] = useState<SiteSectionTab>("stats");

  return (
    <div className="snapshot-tabs">
      <div className="snapshot-tab-list" role="tablist" aria-label="Site sections">
        <button
          type="button"
          role="tab"
          id="site-tab-stats"
          className="snapshot-tab"
          aria-selected={activeTab === "stats"}
          aria-controls="site-panel-stats"
          onClick={() => setActiveTab("stats")}
        >
          Stats
        </button>
        <button
          type="button"
          role="tab"
          id="site-tab-match-details"
          className="snapshot-tab"
          aria-selected={activeTab === "match-details"}
          aria-controls="site-panel-match-details"
          onClick={() => setActiveTab("match-details")}
        >
          Match Details
        </button>
        <button
          type="button"
          role="tab"
          id="site-tab-rules"
          className="snapshot-tab"
          aria-selected={activeTab === "rules"}
          aria-controls="site-panel-rules"
          onClick={() => setActiveTab("rules")}
        >
          Rules
        </button>
        <button
          type="button"
          role="tab"
          id="site-tab-alerts"
          className="snapshot-tab"
          aria-selected={activeTab === "alerts"}
          aria-controls="site-panel-alerts"
          onClick={() => setActiveTab("alerts")}
        >
          Alerts
        </button>
      </div>

      <div
        role="tabpanel"
        id="site-panel-stats"
        aria-labelledby="site-tab-stats"
        className="snapshot-tab-panel"
        hidden={activeTab !== "stats"}
      >
        {stats}
      </div>

      <div
        role="tabpanel"
        id="site-panel-match-details"
        aria-labelledby="site-tab-match-details"
        className="snapshot-tab-panel"
        hidden={activeTab !== "match-details"}
      >
        {matchDetails}
      </div>

      <div
        role="tabpanel"
        id="site-panel-rules"
        aria-labelledby="site-tab-rules"
        className="snapshot-tab-panel"
        hidden={activeTab !== "rules"}
      >
        {rules}
      </div>

      <div
        role="tabpanel"
        id="site-panel-alerts"
        aria-labelledby="site-tab-alerts"
        className="snapshot-tab-panel"
        hidden={activeTab !== "alerts"}
      >
        {alerts}
      </div>
    </div>
  );
}
