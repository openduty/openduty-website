import Link from "next/link";
import { notFound } from "next/navigation";
import { canonical, Questions, ArticleData } from "../../seo";
import catalog from "../catalog.json";
export function generateStaticParams() {
  return catalog.map(({ slug }) => ({ slug }));
}
type Props = { params: Promise<{ slug: string }> };
async function provider({ params }: Props) {
  const { slug } = await params;
  return catalog.find((p) => p.slug === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const p = await provider(props);
  return {
    ...canonical("/compare/" + p.slug),
    title: "OpenDuty vs " + p.name + " | Monitoring alternatives",
    description: p.summary,
  };
}
export default async function Comparison(props: Props) {
  const p = await provider(props);
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-14">
      <ArticleData
        title={"OpenDuty vs " + p.name}
        description={p.summary}
        path={"/compare/" + p.slug}
      />
      <Link className="text-sm font-medium text-accent" href="/compare">
        ← All comparisons
      </Link>
      <h1 className="tools-title">
        OpenDuty vs <em>{p.name}</em>
      </h1>
      <h2 className="text-xl font-semibold">{p.title}</h2>
      <p className="mt-3 max-w-3xl text-lg leading-8 text-muted">{p.summary}</p>
      <table className="my-8 w-full table-fixed text-left text-sm leading-6 wrap-anywhere sm:text-base">
        <thead>
          <tr className="bg-sand">
            <th className="w-[24%] p-2">Workflow</th>
            <th className="p-2">{p.name}</th>
            <th className="p-2 text-accent">OpenDuty</th>
          </tr>
        </thead>
        <tbody>
          {p.rows.map(([topic, a, b]) => (
            <tr key={topic} className="border-b border-line align-top">
              <th scope="row" className="px-2 py-4 font-medium">
                {topic}
              </th>
              <td className="px-2 py-4">{a}</td>
              <td className="px-2 py-4">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="flex flex-wrap gap-3 text-sm text-muted">
        Reviewed 15 December 2026 ·{" "}
        <a className="text-accent hover:underline" href={p.source}>
          {p.sourceName} ↗
        </a>
        <Link className="text-accent" href="/features">
          OpenDuty features →
        </Link>
      </p>
      <section className="mt-10 rounded-2xl bg-sand p-6">
        <h2 className="text-xl font-semibold">Try a small pilot</h2>
        <p className="my-4 leading-7">{p.trial}</p>
        <div className="flex flex-wrap items-center gap-5 text-sm font-medium">
          <Link
            href={"/tools/" + p.tool}
            className="rounded-lg bg-accent px-4 py-3 text-white"
          >
            {p.action}
          </Link>
          <Link className="text-accent" href={"/guides/migrate-from-" + p.slug}>
            Migrate from {p.name} →
          </Link>
        </div>
      </section>
      <Questions
        items={[
          [p.question, p.answer],
          [
            "Can I test the migration before switching alerts?",
            "Yes. Keep the existing alerts active and use a test service with paging disabled. Compare one failure and recovery in both systems before moving production notifications.",
          ],
        ]}
      />
    </main>
  );
}
