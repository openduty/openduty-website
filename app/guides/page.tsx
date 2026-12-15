import Link from "next/link";
import providers from "./providers.json";
export const metadata = {
  title: "Monitoring migration guides | OpenDuty",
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
        Migration <em>guides.</em>
      </h1>
      <p className="mb-8 text-lg text-muted">
        Start with one endpoint. Keep the old alerts running until the new check
        passes a failure and recovery test.
      </p>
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
