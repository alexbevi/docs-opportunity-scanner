"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Variant as BannerVariant } from "@leafygreen-ui/banner";
import { Variant as ButtonVariant } from "@leafygreen-ui/button";

import { LgBanner, LgButton, LgCard, LgH2, LgOption, LgSelect, LgTextInput } from "@/components/leafygreen-compat";

interface CreateSiteFormState {
  name: string;
  baseUrl: string;
  robotsPolicy: "respect" | "ignore";
  scheduleCron: string;
  maxPages: string;
  maxRunMinutes: string;
}

const initialFormState: CreateSiteFormState = {
  name: "",
  baseUrl: "",
  robotsPolicy: "respect",
  scheduleCron: "",
  maxPages: "2000",
  maxRunMinutes: "60"
};

export function SiteCreateForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<CreateSiteFormState>(initialFormState);

  function setField<K extends keyof CreateSiteFormState>(key: K, value: CreateSiteFormState[K]) {
    setForm((previous) => ({
      ...previous,
      [key]: value
    }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const parsedMaxPages = Number(form.maxPages);
    const parsedMaxRunMinutes = Number(form.maxRunMinutes);

    const payload = {
      name: form.name.trim(),
      baseUrl: form.baseUrl.trim(),
      robotsPolicy: form.robotsPolicy,
      scheduleCron: form.scheduleCron.trim() || null,
      maxPages: Number.isFinite(parsedMaxPages) && parsedMaxPages > 0 ? parsedMaxPages : 2000,
      maxRunMinutes: Number.isFinite(parsedMaxRunMinutes) && parsedMaxRunMinutes > 0 ? parsedMaxRunMinutes : 60,
      languageScope: "en"
    };

    try {
      const response = await fetch("/api/sites", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Failed to create site");
      }

      setForm(initialFormState);
      router.refresh();
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Failed to create site");
    } finally {
      setLoading(false);
    }
  }

  return (
    <LgCard as="section" className="lg-card">
      <form onSubmit={onSubmit} className="grid" style={{ gap: 10 }}>
        <LgH2 className="card-title">Create Site</LgH2>
        <div className="form-grid">
          <LgTextInput
            id="site-name"
            label="Name"
            placeholder="LangChain Docs"
            required
            value={form.name}
            onChange={(event: ChangeEvent<HTMLInputElement>) => setField("name", event.currentTarget.value)}
          />
          <LgTextInput
            id="site-base-url"
            label="Base URL"
            type="url"
            placeholder="https://docs.example.com"
            required
            value={form.baseUrl}
            onChange={(event: ChangeEvent<HTMLInputElement>) => setField("baseUrl", event.currentTarget.value)}
          />
          <LgSelect
            id="site-robots-policy"
            label="Robots Policy"
            name="robotsPolicy"
            value={form.robotsPolicy}
            onChange={(value: string) => setField("robotsPolicy", value as CreateSiteFormState["robotsPolicy"])}
          >
            <LgOption value="respect">Respect robots.txt</LgOption>
            <LgOption value="ignore">Ignore robots.txt</LgOption>
          </LgSelect>
          <LgTextInput
            id="site-schedule"
            label="Daily Schedule (Cron, optional)"
            optional
            placeholder="0 6 * * *"
            value={form.scheduleCron}
            onChange={(event: ChangeEvent<HTMLInputElement>) => setField("scheduleCron", event.currentTarget.value)}
          />
          <LgTextInput
            id="site-max-pages"
            label="Max Pages"
            type="number"
            min={1}
            max={10000}
            value={form.maxPages}
            onChange={(event: ChangeEvent<HTMLInputElement>) => setField("maxPages", event.currentTarget.value)}
          />
          <LgTextInput
            id="site-max-run-minutes"
            label="Max Run Minutes"
            type="number"
            min={1}
            max={720}
            value={form.maxRunMinutes}
            onChange={(event: ChangeEvent<HTMLInputElement>) => setField("maxRunMinutes", event.currentTarget.value)}
          />
        </div>
        {error ? <LgBanner variant={BannerVariant.Danger}>{error}</LgBanner> : null}
        <div className="form-actions">
          <LgButton
            type="submit"
            variant={ButtonVariant.Primary}
            isLoading={loading}
            loadingText="Creating..."
            disabled={loading}
          >
            Create Site
          </LgButton>
        </div>
      </form>
    </LgCard>
  );
}
