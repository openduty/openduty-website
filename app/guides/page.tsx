import Link from "next/link";
import providers from "./providers.json";
import { canonical } from "../seo";
export const metadata = {
  ...canonical("/guides"),
  title: "Monitoring tutorials and migration guides | OpenDuty",
  description:
    "Move checks from UptimeRobot, Better Stack or Uptime Kuma with a test service and a rollback plan.",
};
export default function Guides() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-14">
      <Link className="text-sm font-medium text-accent" href="/tools">
        ← Free tools
      </Link>
      <h1 className="tools-title">
        Monitoring <em>guides.</em>
      </h1>
      <p className="mb-8 text-lg text-muted">
        Verify a site move, prepare an incident update or migrate your monitors.
      </p>
      <div className="mb-10 grid gap-4 sm:grid-cols-2">
        <Link
          className="rounded-xl bg-sand p-6 font-semibold leading-7 hover:text-accent"
          href="/guides/verify-dns-and-tls"
        >
          Verify DNS and TLS after a site move →
        </Link>
        <Link
          className="rounded-xl bg-sand p-6 font-semibold leading-7 hover:text-accent"
          href="/guides/incident-communication"
        >
          Write an incident update with Markdown templates →
        </Link>
        <Link
          className="rounded-xl bg-sand p-6 font-semibold leading-7 hover:text-accent"
          href="/guides/monitor-github-actions-schedules"
        >
          Catch missed GitHub Actions scheduled runs →
        </Link>
        <Link
          className="rounded-xl bg-sand p-6 font-semibold leading-7 hover:text-accent"
          href="/guides/examples"
        >
          Copy-paste examples for heartbeats and regional checks →
        </Link>
      </div>
      <h2 className="mb-5 text-2xl font-semibold">Migration guides</h2>
      {providers.map((p) => (
        <Link
          key={p.slug}
          href={"/guides/" + p.slug}
          className="block border-t border-line py-6 hover:text-accent"
        >
          <h2 className="text-xl font-semibold">Migrate from {p.name} →</h2>
          <p className="mt-2 text-muted">{p.summary}</p>
        </Link>
      ))}
    </main>
  );
}
