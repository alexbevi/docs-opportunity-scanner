"use client";

import { CancelScanButton } from "@/components/cancel-scan-button";
import { DeleteSiteButton } from "@/components/delete-site-button";
import { PurgeSiteButton } from "@/components/purge-site-button";
import { RunSiteButton } from "@/components/run-site-button";
import { useSiteRunState } from "@/components/use-site-run-state";

interface SiteActionButtonsProps {
  siteId: string;
  siteName?: string;
  redirectToHome?: boolean;
  initialHasActiveJob?: boolean;
}

export function SiteActionButtons({
  siteId,
  siteName,
  redirectToHome = false,
  initialHasActiveJob = false
}: SiteActionButtonsProps) {
  const { hasActiveJob } = useSiteRunState<{ status: "running" | "succeeded" | "failed" | "cancelled" }>({
    siteId,
    initialHasActiveJob
  });

  if (hasActiveJob) {
    return <CancelScanButton siteId={siteId} />;
  }

  return (
    <>
      <RunSiteButton siteId={siteId} />
      <PurgeSiteButton siteId={siteId} />
      <DeleteSiteButton siteId={siteId} siteName={siteName} redirectToHome={redirectToHome} />
    </>
  );
}
