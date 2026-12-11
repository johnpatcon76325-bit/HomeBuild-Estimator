import type { Metadata, Viewport } from "next";
import { publicPath } from "@/lib/public-path";
import "./globals.css";

export const metadata: Metadata = {
  title: "JobLock+ Electro Takeoff",
  description:
    "Mobile takeoff for North Carolina residential rough-in and trim-out: wire, devices, waste, and a supply-house text.",
  applicationName: "JobLock+",
  manifest: publicPath("/manifest.webmanifest"),
  appleWebApp: { capable: true, title: "JobLock+", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#070b10",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-ink text-slate-50 antialiased">{children}</body>
    </html>
  );
}
