import type { Metadata } from "next";
import Link from "next/link";

import "@/app/globals.css";
import { AppLeafyGreenProvider } from "@/components/leafygreen-provider";

export const metadata: Metadata = {
  title: "Docs Opportunity Scanner",
  description: "Track MongoDB and competitor mentions across documentation sites"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AppLeafyGreenProvider>
          <div className="app-shell">
            <header className="topbar">
              <div className="topbar-content">
                <Link href="/" className="brand">
                  Docs Opportunity Scanner
                </Link>
              </div>
            </header>
            <main className="container">{children}</main>
          </div>
        </AppLeafyGreenProvider>
      </body>
    </html>
  );
}
