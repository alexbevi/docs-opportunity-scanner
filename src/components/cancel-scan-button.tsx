"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Variant as BannerVariant } from "@leafygreen-ui/banner";
import { Size as ButtonSize, Variant as ButtonVariant } from "@leafygreen-ui/button";

import { CancelScanIcon } from "@/components/action-button-icons";
import { LgBanner, LgButton } from "@/components/leafygreen-compat";

export function CancelScanButton({ siteId }: { siteId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/sites/${siteId}/runs`, {
        method: "DELETE"
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Failed to cancel scan");
      }

      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Failed to cancel scan");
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
        leftGlyph={<CancelScanIcon />}
        onClick={onClick}
        disabled={loading}
        isLoading={loading}
        loadingText="Cancelling..."
      >
        Cancel
      </LgButton>
      {error ? (
        <LgBanner variant={BannerVariant.Danger} className="inline-banner">
          {error}
        </LgBanner>
      ) : null}
    </div>
  );
}
