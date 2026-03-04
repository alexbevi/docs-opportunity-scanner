"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Variant as BannerVariant } from "@leafygreen-ui/banner";
import { Size as ButtonSize, Variant as ButtonVariant } from "@leafygreen-ui/button";

import { PurgeIcon } from "@/components/action-button-icons";
import { LgBanner, LgButton } from "@/components/leafygreen-compat";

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
    <div className="button-stack">
      <LgButton
        type="button"
        size={ButtonSize.XSmall}
        variant={ButtonVariant.DangerOutline}
        leftGlyph={<PurgeIcon />}
        onClick={onClick}
        disabled={loading}
        isLoading={loading}
        loadingText="Purging..."
      >
        Purge
      </LgButton>
      {error ? (
        <LgBanner variant={BannerVariant.Danger} className="inline-banner">
          {error}
        </LgBanner>
      ) : null}
    </div>
  );
}
