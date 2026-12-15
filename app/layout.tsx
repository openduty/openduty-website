import type { Metadata } from "next";
import { GeistSans as geistSans } from "geist/font/sans";
import { GeistMono as geistMono } from "geist/font/mono";
import "./globals.css";
import { agent } from "./agent.mjs";
import { Header, Footer } from "./site";
import { ConversionEvents } from "./track";
import { WebMcp } from "./web-mcp";

export const metadata: Metadata = {
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION }
      : undefined,
  },
  other: Object.fromEntries(
    Object.entries(agent).map(([key, value]) => [`agent:${key}`, value]),
  ),
  title: "OpenDuty — Uptime monitoring, hosted or self-hosted",
  description:
    "Open-source uptime monitoring and status pages. Use our hosted service or run it on your own servers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <WebMcp />
        <ConversionEvents />
        <Header />
        {children}
        <Footer />
      </body>
    </html>
  );
}
