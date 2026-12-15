import { Generator } from "../workbench";
import { Switcher } from "../switcher";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Terminal } from "lucide-react";
import catalog from "../catalog.json";
import { CronTester } from "../cron-tester";
import { Checker } from "../checker";
export const dynamicParams = false;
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
  return { title: t.title + " | OpenDuty Free Tools", description: t.hint };
}
export default async function ToolPage(props: Props) {
  const t = await current(props);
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
      <h1 className="tools-title">{t.title}</h1>
      <p className="mb-8 max-w-2xl text-lg leading-relaxed text-muted">
        {t.hint}
      </p>
      {["postmortem", "statuspage"].includes(t.id) ? (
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
