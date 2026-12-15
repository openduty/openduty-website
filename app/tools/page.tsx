import Link from "next/link";
import { Terminal, ArrowRight } from "lucide-react";
import { Directory } from "./directory";
export const metadata = {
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
      <Directory />
      <Link
        href="/guides"
        className="mt-10 inline-block font-medium text-accent"
      >
        Moving from UptimeRobot, Better Stack or Uptime Kuma? Read the guides →
      </Link>
    </main>
  );
}
