"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Variant as BannerVariant } from "@leafygreen-ui/banner";
import { Size as ButtonSize, Variant as ButtonVariant } from "@leafygreen-ui/button";

import { DeleteSiteIcon } from "@/components/action-button-icons";
import { LgBanner, LgButton } from "@/components/leafygreen-compat";

interface DeleteSiteButtonProps {
  siteId: string;
  siteName?: string;
  redirectToHome?: boolean;
}

export function DeleteSiteButton({ siteId, siteName, redirectToHome = false }: DeleteSiteButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    const siteLabel = siteName?.trim() ? `"${siteName.trim()}"` : "this site";
    const confirmed = window.confirm(
      `Delete ${siteLabel} and all related data (jobs, runs, snapshots, alerts, metrics, and site rules)? This cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/sites/${siteId}`, {
        method: "DELETE"
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Failed to delete site");
      }

      if (redirectToHome) {
        router.push("/");
      } else {
        router.refresh();
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Failed to delete site");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="button-stack">
      <LgButton
        type="button"
        size={ButtonSize.XSmall}
        variant={ButtonVariant.Danger}
        leftGlyph={<DeleteSiteIcon />}
        onClick={onClick}
        disabled={loading}
        isLoading={loading}
        loadingText="Deleting..."
      >
        Delete
      </LgButton>
      {error ? (
        <LgBanner variant={BannerVariant.Danger} className="inline-banner">
          {error}
        </LgBanner>
      ) : null}
    </div>
  );
}
