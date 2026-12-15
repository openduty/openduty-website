import { Badge } from "../badge";
import { canonical, JsonLd, origin } from "../../seo";
import { workflows } from "../related";
import { Generator } from "../workbench";
import { Switcher } from "../switcher";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Terminal } from "lucide-react";
import catalog from "../catalog.json";
import { CronTester } from "../cron-tester";
import { Checker } from "../checker";

export function generateStaticParams() {
  return catalog.map(({ slug }) => ({ slug }));
}
type Props = { params: Promise<{ slug: string }> };
async function current({ params }: Props) {
  const { slug } = await params;
  return catalog.find((t) => t.slug === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const t = await current(props);
  return {
    ...canonical("/tools/" + t.slug),
    title: t.title + " | OpenDuty Free Tools",
    description: t.hint,
  };
}
export default async function ToolPage(props: Props) {
  const t = await current(props);
  const workflow = workflows.find((w) => w.tools.includes(t.id))!;
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-8 sm:py-16">
      <div className="flex flex-wrap justify-between gap-4 text-sm font-medium text-accent">
        <Link href="/tools" className="flex items-center gap-2">
          <ArrowLeft size={16} />
          All free tools
        </Link>
        <Switcher slug={t.slug} />
        <Link
          href="/tools/agents"
          className="flex items-center gap-2 max-sm:order-1"
        >
          <Terminal size={16} />
          Use with agents
        </Link>
      </div>
      <JsonLd
        value={{
          "@type": "WebApplication",
          name: t.title,
          description: t.hint,
          url: origin + "/tools/" + t.slug,
          applicationCategory: "DeveloperApplication",
          operatingSystem: "Any",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        }}
      />
      <h1 className="tools-title">{t.title}</h1>
      <p className="mb-8 max-w-2xl text-lg leading-relaxed text-muted">
        {t.hint}
      </p>
      {t.id === "badge" ? (
        <Badge />
      ) : ["postmortem", "statuspage"].includes(t.id) ? (
        <Generator key={t.id} status={t.id === "statuspage"} />
      ) : t.id === "cron" ? (
        <CronTester />
      ) : (
        <Checker key={t.id} selected={t.id} />
      )}
      {["postmortem", "statuspage", "cron", "propagation"].includes(t.id) && (
        <a
          href="https://app.openduty.com"
          className="mt-6 inline-block font-semibold text-accent hover:underline"
        >
          {
            {
              postmortem: "Review incidents",
              statuspage: "Create a live status page",
              cron: "Set up a heartbeat",
              propagation: "Monitor DNS changes",
            }[t.id]
          }{" "}
          in OpenDuty →
        </a>
      )}
      {["tls", "dns", "propagation", "cron", "uptime", "health"].includes(
        t.id,
      ) && (
        <p className="mt-6 text-sm text-muted">
          Moving existing checks?{" "}
          <Link href="/guides" className="font-medium text-accent">
            Read the migration guides →
          </Link>
        </p>
      )}
      <nav
        aria-label="Related resources"
        className="mt-6 flex flex-wrap gap-x-6 gap-y-3 border-t border-line pt-5 text-sm font-medium text-accent"
      >
        <Link href={"/features#" + workflow.feature}>{workflow.label} →</Link>
        {["postmortem", "statuspage", "cost"].includes(t.id) && (
          <Link href="/guides/incident-communication">
            Incident templates →
          </Link>
        )}
        {["dns", "tls", "propagation", "records"].includes(t.id) && (
          <Link href="/guides/verify-dns-and-tls">
            DNS and TLS walkthrough →
          </Link>
        )}
        {["sla", "statuspage", "uptime"].includes(t.id) && (
          <Link href="/tools/uptime-badge">Create an uptime badge →</Link>
        )}
      </nav>
      <h2 className="mt-10 font-semibold">More in {t.group}</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        {catalog
          .filter((x) => x.group === t.group && x.id !== t.id)
          .map((x) => (
            <Link
              className="rounded-lg bg-sand px-4 py-3 text-sm hover:text-accent"
              href={"/tools/" + x.slug}
              key={x.id}
            >
              {x.title}
            </Link>
          ))}
      </div>
    </main>
  );
}
