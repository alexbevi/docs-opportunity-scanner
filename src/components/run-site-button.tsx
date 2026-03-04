"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RunSiteButton({ siteId }: { siteId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/sites/${siteId}/runs`, {
        method: "POST"
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Failed to enqueue scan");
      }

      router.refresh();
    } catch (clickError) {
      setError(clickError instanceof Error ? clickError.message : "Failed to enqueue scan");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <button type="button" onClick={handleClick} disabled={loading}>
        {loading ? "Queueing..." : "Run Scan"}
      </button>
      {error ? <span style={{ color: "var(--danger)", fontSize: 12 }}>{error}</span> : null}
    </div>
  );
}
