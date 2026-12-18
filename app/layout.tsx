import type { Metadata } from "next";
import { GeistSans as geistSans } from "geist/font/sans";
import { GeistMono as geistMono } from "geist/font/mono";
import "./globals.css";
import { agent } from "./agent.mjs";
import { Header, Footer } from "./site";
import { ConversionEvents } from "./track";
import { WebMcp } from "./web-mcp";

export const metadata: Metadata = {
  other: Object.fromEntries(
    Object.entries(agent).map(([key, value]) => [`agent:${key}`, value]),
  ),
  title: "OpenDuty — Uptime monitoring, hosted or self-hosted",
  description:
    "Open-source uptime monitoring and status pages. Use our hosted service or run it on your own servers.",
  openGraph: {
    type: "website",
    siteName: "OpenDuty",
    images: [{ url: "https://openduty.com/og.png", width: 1200, height: 630, alt: "OpenDuty" }],
  },
  twitter: { card: "summary_large_image", images: ["https://openduty.com/og.png"] },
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
