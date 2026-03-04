"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Variant as BannerVariant } from "@leafygreen-ui/banner";
import { Variant as ButtonVariant } from "@leafygreen-ui/button";

import { LgBanner, LgBody, LgButton, LgCard, LgH2, LgTextArea, LgTextInput } from "@/components/leafygreen-compat";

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
  const [competitorsText, setCompetitorsText] = useState(() => competitors.join(", "));
  const [rulesJsonText, setRulesJsonText] = useState(() => initialRulesJson);

  useEffect(() => {
    setCompetitorsText(competitors.join(", "));
    setRulesJsonText(initialRulesJson);
  }, [competitors, initialRulesJson]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const parsedRules = JSON.parse(rulesJsonText) as ExpressionRuleInput[];
      const payload = {
        competitors: competitorsText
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
    <LgCard as="section" className="lg-card">
      <form onSubmit={onSubmit} className="grid" style={{ gap: 10 }}>
        <LgH2 className="card-title">Keyword Rules</LgH2>
        <LgBody className="muted" style={{ margin: 0 }}>
          Active source: <strong>{source === "site" ? "Site Override" : "Global Default"}</strong>
        </LgBody>
        <LgTextInput
          id="competitors"
          label="Competitor IDs (comma-separated)"
          value={competitorsText}
          onChange={(event: ChangeEvent<HTMLInputElement>) => setCompetitorsText(event.currentTarget.value)}
        />
        <LgTextArea
          id="rulesJson"
          label="Expression Rules (JSON array)"
          rows={14}
          value={rulesJsonText}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>) => setRulesJsonText(event.currentTarget.value)}
        />
        {error ? <LgBanner variant={BannerVariant.Danger}>{error}</LgBanner> : null}
        <div className="form-actions form-actions-left">
          <LgButton
            type="submit"
            variant={ButtonVariant.Primary}
            isLoading={saving}
            loadingText="Saving..."
            disabled={saving}
          >
            Save Site Rules
          </LgButton>
        </div>
      </form>
    </LgCard>
  );
}
