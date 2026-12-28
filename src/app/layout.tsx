import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import "./globals.css";
import "./onboarding.css";
import "../components/BudgetDonut.css";
import type { Metadata, Viewport } from "next";
import { AppProviders } from "@/components/AppProviders";

export const metadata: Metadata = {
  title: "OpenWalley · Local-first personal finance",
  description: "Track income, expenses and account balances in an open-source personal ledger that works offline.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/brand/app-icon.svg", type: "image/svg+xml" },
      { url: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/brand/touch-icon.png",
  },
  openGraph: {
    title: "OpenWalley · Local-first personal finance",
    description: "Track income, expenses and account balances in an open-source personal ledger that works offline.",
    url: "https://openwalley.mteck.tech/",
    siteName: "OpenWalley",
    images: [{ url: "https://openwalley.mteck.tech/brand/openwalley-social.png", width: 1200, height: 630 }],
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#171717",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
