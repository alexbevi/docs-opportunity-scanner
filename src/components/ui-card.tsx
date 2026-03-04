"use client";

import { LgCard } from "@/components/leafygreen-compat";

interface UiCardProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  as?: "div" | "section" | "article";
}

export function UiCard({ children, className, style, as = "section" }: UiCardProps) {
  return (
    <LgCard as={as} className={className ? `lg-card ${className}` : "lg-card"} style={style}>
      {children}
    </LgCard>
  );
}
