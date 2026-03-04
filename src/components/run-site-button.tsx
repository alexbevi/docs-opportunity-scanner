"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Variant as BannerVariant } from "@leafygreen-ui/banner";
import { Size as ButtonSize, Variant as ButtonVariant } from "@leafygreen-ui/button";

import { LgBanner, LgButton } from "@/components/leafygreen-compat";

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
    <div className="button-stack">
      <LgButton
        type="button"
        size={ButtonSize.Small}
        variant={ButtonVariant.Primary}
        onClick={handleClick}
        disabled={loading}
        isLoading={loading}
        loadingText="Queueing..."
      >
        Run Scan
      </LgButton>
      {error ? (
        <LgBanner variant={BannerVariant.Danger} className="inline-banner">
          {error}
        </LgBanner>
      ) : null}
    </div>
  );
}
