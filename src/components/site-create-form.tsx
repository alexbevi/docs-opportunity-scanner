"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function SiteCreateForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload = {
      name: String(formData.get("name") ?? ""),
      baseUrl: String(formData.get("baseUrl") ?? ""),
      robotsPolicy: String(formData.get("robotsPolicy") ?? "respect"),
      scheduleCron: String(formData.get("scheduleCron") ?? "").trim() || null,
      maxPages: Number(formData.get("maxPages") ?? 2000),
      maxRunMinutes: Number(formData.get("maxRunMinutes") ?? 60),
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

      form.reset();
      router.refresh();
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Failed to create site");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card grid" style={{ gap: 12 }}>
      <h2 className="card-title">Create Site</h2>
      <div className="form-grid">
        <div>
          <label htmlFor="site-name">Name</label>
          <input id="site-name" name="name" placeholder="LangChain Docs" required />
        </div>
        <div>
          <label htmlFor="site-base-url">Base URL</label>
          <input id="site-base-url" name="baseUrl" placeholder="https://docs.example.com" required />
        </div>
        <div>
          <label htmlFor="site-robots-policy">Robots Policy</label>
          <select id="site-robots-policy" name="robotsPolicy" defaultValue="respect">
            <option value="respect">Respect robots.txt</option>
            <option value="ignore">Ignore robots.txt</option>
          </select>
        </div>
        <div>
          <label htmlFor="site-schedule">Daily Schedule (Cron, optional)</label>
          <input id="site-schedule" name="scheduleCron" placeholder="0 6 * * *" />
        </div>
        <div>
          <label htmlFor="site-max-pages">Max Pages</label>
          <input id="site-max-pages" name="maxPages" type="number" min={1} max={10000} defaultValue={2000} />
        </div>
        <div>
          <label htmlFor="site-max-run-minutes">Max Run Minutes</label>
          <input
            id="site-max-run-minutes"
            name="maxRunMinutes"
            type="number"
            min={1}
            max={720}
            defaultValue={60}
          />
        </div>
      </div>
      {error ? <span style={{ color: "var(--danger)" }}>{error}</span> : null}
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button type="submit" disabled={loading}>
          {loading ? "Creating..." : "Create Site"}
        </button>
      </div>
    </form>
  );
}
