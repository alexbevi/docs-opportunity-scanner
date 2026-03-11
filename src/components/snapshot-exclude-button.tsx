"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Variant as BannerVariant } from "@leafygreen-ui/banner";
import { Size as ButtonSize, Variant as ButtonVariant } from "@leafygreen-ui/button";

import { LgBanner, LgButton } from "@/components/leafygreen-compat";

export function SnapshotExcludeButton({
  siteId,
  snapshotId,
  excluded
}: {
  siteId: string;
  snapshotId: string;
  excluded: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/sites/${siteId}/snapshots/${snapshotId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          excluded: !excluded
        })
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Failed to update snapshot");
      }

      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Failed to update snapshot");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="button-stack">
      <LgButton
        type="button"
        size={ButtonSize.Small}
        variant={excluded ? ButtonVariant.PrimaryOutline : ButtonVariant.DangerOutline}
        onClick={onClick}
        disabled={loading}
        isLoading={loading}
        loadingText="Saving..."
      >
        {excluded ? "Mark Included" : "Mark Excluded"}
      </LgButton>
      {error ? (
        <LgBanner variant={BannerVariant.Danger} className="inline-banner">
          {error}
        </LgBanner>
      ) : null}
    </div>
  );
}
