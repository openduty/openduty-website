import Link from "next/link";
import { canonical } from "../seo";
import catalog from "./catalog.json";
export const metadata = {
  ...canonical("/compare"),
  title: "Compare uptime monitoring tools | OpenDuty",
  description:
    "Compare monitoring intervals, on-call workflows and self-hosted checks with three practical pilots.",
};
export default function Compare() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-14">
      <Link href="/features" className="font-medium text-accent">
        ← OpenDuty features
      </Link>
      <h1 className="tools-title">
        Compare <em>monitoring tools.</em>
      </h1>
      <p className="mb-9 text-lg text-muted">
        Choose the problem you want to test before switching providers.
      </p>
      {catalog.map((p) => (
        <Link
          className="block border-t border-line py-6 hover:text-accent"
          href={"/compare/" + p.slug}
          key={p.slug}
        >
          <h2 className="text-xl font-semibold">OpenDuty vs {p.name} →</h2>
          <p className="mt-2 text-muted">{p.title}</p>
        </Link>
      ))}
    </main>
  );
}
