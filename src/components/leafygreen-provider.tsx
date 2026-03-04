"use client";

import { LgProvider } from "@/components/leafygreen-compat";

export function AppLeafyGreenProvider({ children }: { children: React.ReactNode }) {
  return <LgProvider baseFontSize={16}>{children}</LgProvider>;
}
