"use client";

import { LgBadge } from "@/components/leafygreen-compat";

type BadgeContext = "classification" | "alert" | "run" | "severity";

interface StatusBadgeProps {
  value: string;
  context?: BadgeContext;
}

function toBadgeVariant(value: string, context: BadgeContext): "green" | "yellow" | "red" | "blue" | "lightgray" {
  const normalized = value.toLowerCase();

  if (context === "classification") {
    if (normalized === "exclusive") {
      return "green";
    }
    if (normalized === "comparative") {
      return "yellow";
    }
    return "lightgray";
  }

  if (context === "alert") {
    return normalized === "open" ? "red" : "blue";
  }

  if (context === "severity") {
    if (normalized === "critical" || normalized === "high") {
      return "red";
    }
    if (normalized === "medium") {
      return "yellow";
    }
    return "blue";
  }

  if (normalized === "succeeded") {
    return "green";
  }
  if (normalized === "pending") {
    return "yellow";
  }
  if (normalized === "running") {
    return "blue";
  }
  if (normalized === "failed" || normalized === "cancelled") {
    return "red";
  }

  return "lightgray";
}

export function StatusBadge({ value, context = "classification" }: StatusBadgeProps) {
  return (
    <LgBadge className="status-badge" variant={toBadgeVariant(value, context)}>
      {value}
    </LgBadge>
  );
}
