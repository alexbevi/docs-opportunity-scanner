"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Size as ButtonSize, Variant as ButtonVariant } from "@leafygreen-ui/button";

import { LgButton } from "@/components/leafygreen-compat";

export function AckAlertButton({ alertId, disabled }: { alertId: string; disabled?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function onClick() {
    setLoading(true);
    try {
      await fetch(`/api/alerts/${alertId}/ack`, {
        method: "POST"
      });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <LgButton
      type="button"
      size={ButtonSize.Small}
      variant={ButtonVariant.Default}
      onClick={onClick}
      disabled={disabled || loading}
      isLoading={loading}
      loadingText="Saving..."
    >
      Acknowledge
    </LgButton>
  );
}
