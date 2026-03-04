"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

interface ExpressionRuleInput {
  id: string;
  name: string;
  expression: string;
  description?: string;
}

interface RulesetEditorProps {
  siteId: string;
  source: "site" | "global";
  competitors: string[];
  expressionRules: ExpressionRuleInput[];
}

export function RulesetEditor({ siteId, source, competitors, expressionRules }: RulesetEditorProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initialRulesJson = useMemo(() => JSON.stringify(expressionRules, null, 2), [expressionRules]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    const competitorsRaw = String(formData.get("competitors") ?? "");
    const rulesJson = String(formData.get("rulesJson") ?? "[]");

    try {
      const parsedRules = JSON.parse(rulesJson) as ExpressionRuleInput[];
      const payload = {
        competitors: competitorsRaw
          .split(",")
          .map((value) => value.trim().toLowerCase())
          .filter(Boolean),
        expressionRules: parsedRules
      };

      const response = await fetch(`/api/sites/${siteId}/ruleset`, {
        method: "PUT",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Failed to update ruleset");
      }

      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to update ruleset");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card grid" style={{ gap: 10 }}>
      <h2 className="card-title">Keyword Rules</h2>
      <p className="muted" style={{ margin: 0 }}>
        Active source: <strong>{source === "site" ? "Site Override" : "Global Default"}</strong>
      </p>
      <div>
        <label htmlFor="competitors">Competitor IDs (comma-separated)</label>
        <input id="competitors" name="competitors" defaultValue={competitors.join(", ")} />
      </div>
      <div>
        <label htmlFor="rulesJson">Expression Rules (JSON array)</label>
        <textarea id="rulesJson" name="rulesJson" rows={12} defaultValue={initialRulesJson} />
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save Site Rules"}
        </button>
        {error ? <span style={{ color: "var(--danger)" }}>{error}</span> : null}
      </div>
    </form>
  );
}
