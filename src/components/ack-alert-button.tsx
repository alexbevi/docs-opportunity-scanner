"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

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
    <button type="button" className="secondary" onClick={onClick} disabled={disabled || loading}>
      {loading ? "Saving..." : "Acknowledge"}
    </button>
  );
}
