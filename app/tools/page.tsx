import Link from "next/link";
import { Terminal, ArrowRight } from "lucide-react";
import { Directory } from "./directory";
import { canonical, Questions } from "../seo";
export const metadata = {
  ...canonical("/tools"),
  title: "Free website and DNS tools | OpenDuty",
  description:
    "Check speed, uptime, DNS, certificates and email, or plan on-call work. Free browser tools and an API for agents.",
};
export default function Tools() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-12 sm:px-6 sm:py-16">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="tools-title">
            Free <em>tools.</em>
          </h1>
          <p className="text-lg text-muted">
            Choose a check, calculator or generator. No account required.
          </p>
        </div>
        <Link
          href="/tools/agents"
          className="inline-flex items-center gap-3 rounded-lg bg-accent px-5 py-3 font-medium text-white hover:bg-accent-dark"
        >
          <Terminal size={18} />
          API &amp; MCP for agents
          <ArrowRight size={16} />
        </Link>
      </div>
      <section aria-labelledby="share" className="mb-10 rounded-2xl bg-sand p-6">
        <h2 id="share" className="text-xl font-semibold">
          Share securely
        </h2>
        <p className="mt-1 text-sm text-muted">
          Encrypted in your browser. Links expire and we cannot read them.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            ["secret-share", "One-time secret", "A password or key that opens once."],
            ["pastebin", "Encrypted pastebin", "Text with an expiring link."],
            ["send-file", "Send a file", "Up to 10 MB, deleted after download."],
          ].map(([slug, name, text]) => (
            <Link key={slug} href={"/tools/" + slug} className="rounded-xl bg-white p-4 hover:text-accent">
              <span className="font-semibold">{name}</span>
              <span className="mt-1 block text-sm text-muted">{text}</span>
            </Link>
          ))}
        </div>
      </section>
      <Directory />
      <Link
        href="/guides"
        className="mt-10 inline-block font-medium text-accent"
      >
        Moving from UptimeRobot, Better Stack or Uptime Kuma? Read the guides →
      </Link>
      <Questions
        items={[
          [
            "Can I use these tools without an account?",
            "Yes. Public checks and calculators are available in the browser, through the JSON API and over MCP. Network checks are rate limited.",
          ],
          [
            "What is included in a shared report?",
            "Review the summary before copying its link. The domain is optional. The link excludes screenshots, response headers, full URLs and incident drafts. Recipients can edit the snapshot, so run a fresh check for current results.",
          ],
          [
            "How does OpenDuty measure usage?",
            "We count tool requests, successful responses, exports and clicks to OpenDuty by tool and channel. These counts exclude form values, tested domains and visitor IDs. Browser analytics respect Do Not Track and Global Privacy Control.",
          ],
        ]}
      />
    </main>
  );
}
