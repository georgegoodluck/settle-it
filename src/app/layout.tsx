import "@fontsource-variable/anybody/standard.css";
import "@fontsource-variable/instrument-sans/index.css";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { appUrl } from "@/lib/url";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: "Settle It: swipe to settle petty arguments", template: "%s · Settle It" },
  description: "Post a petty argument. Strangers swipe. You get a ruling.",
  openGraph: { siteName: "Settle It", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#ff8a3d", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        {/* Counts visits without cookies. The script only exists on Vercel. */}
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
