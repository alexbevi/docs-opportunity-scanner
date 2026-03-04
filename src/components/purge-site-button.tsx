"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function PurgeSiteButton({ siteId }: { siteId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    const confirmed = window.confirm(
      "Purge all scraped data for this site (runs, snapshots, alerts, and metrics)? The site configuration will be kept. This cannot be undone."
    );

    if (!confirmed) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/sites/${siteId}/purge`, {
        method: "POST"
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Failed to purge site");
      }

      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Failed to purge site");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <button type="button" className="secondary" onClick={onClick} disabled={loading}>
        {loading ? "Purging..." : "Purge"}
      </button>
      {error ? <span style={{ color: "var(--danger)", fontSize: 12 }}>{error}</span> : null}
    </div>
  );
}
