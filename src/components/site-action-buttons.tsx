"use client";

import { useEffect, useState } from "react";

import { CancelScanButton } from "@/components/cancel-scan-button";
import { DeleteSiteButton } from "@/components/delete-site-button";
import { PurgeSiteButton } from "@/components/purge-site-button";
import { RunSiteButton } from "@/components/run-site-button";

type RunStatus = "running" | "succeeded" | "failed" | "cancelled";

interface RunsResponse {
  items?: Array<{ status: RunStatus }>;
  isJobRunning?: boolean;
}

interface SiteActionButtonsProps {
  siteId: string;
  siteName?: string;
  redirectToHome?: boolean;
  initialIsRunning?: boolean;
}

export function SiteActionButtons({
  siteId,
  siteName,
  redirectToHome = false,
  initialIsRunning = false
}: SiteActionButtonsProps) {
  const [isRunning, setIsRunning] = useState(initialIsRunning);

  useEffect(() => {
    let mounted = true;

    const poll = async () => {
      try {
        const response = await fetch(`/api/sites/${siteId}/runs?limit=1`, { cache: "no-store" });
        if (!response.ok || !mounted) {
          return;
        }

        const body = (await response.json()) as RunsResponse;
        const latestRunStatus = body.items?.[0]?.status;
        const running = body.isJobRunning ?? latestRunStatus === "running";

        if (mounted) {
          setIsRunning(running);
        }
      } catch {
        // Keep last known action state on transient polling failures.
      }
    };

    void poll();
    const timer = window.setInterval(() => {
      void poll();
    }, 2500);

    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, [siteId]);

  if (isRunning) {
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
