import { ArticleData } from "../../seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import providers from "../providers.json";

export function generateStaticParams() {
  return providers.map(({ slug }) => ({ slug }));
}
type Props = { params: Promise<{ slug: string }> };
async function provider({ params }: Props) {
  const { slug } = await params;
  return providers.find((p) => p.slug === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const p = await provider(props);
  return {
    title: "Migrate from " + p.name + " to OpenDuty",
    description: p.summary,
    alternates: { canonical: "https://openduty.com/guides/" + p.slug },
  };
}
const preview = `cat > pilot.json <<'JSON'
[
  {"name":"API","kind":"http","paused":false},
  {"name":"Staging","kind":"http","paused":true},
  {"name":"Webhook","kind":"push","paused":false}
]
JSON
jq 'group_by(if .paused then "paused" elif .kind=="http"
  then "review" else "manual" end) | map(map(.name))' pilot.json`;
const create = `jq -n --arg svc "$SERVICE_ID" --arg target "$TARGET" --arg zone "$REGION" '
  {service_id:$svc, name:"API pilot", kind:"http", target:$target,
   interval_seconds:300, timeout_seconds:10,
   agent_selector:{region:$zone}, config:{expect_status:[200]}}' > check.json
cat check.json`;
const apply = `curl -fsS -X POST "$OPENDUTY/api/v1/checks" \\
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \\
  --data-binary @check.json | jq -er .id`;
const rollback = `curl -fsS -X PATCH "$OPENDUTY/api/v1/checks/$CHECK_ID" \\
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \\
  -d '{"enabled":false}'`;
function Code({ text }: { text: string }) {
  return (
    <pre className="overflow-auto rounded-xl bg-ink p-5 text-sm leading-6 text-white">
      {text}
    </pre>
  );
}
export default async function Guide(props: Props) {
  const p = await provider(props);
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-14">
      <Link href="/guides" className="text-sm font-medium text-accent">
        ← Migration guides
      </Link>
      <ArticleData
        title={"Migrate from " + p.name + " to OpenDuty"}
        description={p.summary}
        path={"/guides/" + p.slug}
      />
      <h1 className="tools-title">Migrate from {p.name} to OpenDuty</h1>
      <p className="mb-6 text-xl leading-8 text-muted">{p.summary}</p>
      <Link
        className="mb-5 inline-block font-medium text-accent"
        href={"/compare/" + p.slug.replace(/^migrate-from-/, "")}
      >
        Compare {p.name} and OpenDuty →
      </Link>
      <article className="space-y-5 leading-7 [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-semibold [&_a]:text-accent [&_a]:underline">
        <p className="rounded-xl bg-sand p-5">
          This manual walkthrough uses the OpenDuty checks API and a self-hosted
          agent. Follow the{" "}
          <a href={"https://github.com/openduty/openduty/issues/" + p.issue}>
            native importer issue
          </a>{" "}
          for automation progress.
        </p>
        <h2>1. Collect a read-only inventory</h2>
        <p>{p.collect}</p>
        <p>
          <a href={p.source}>{p.link}</a>
          {p.issue === 132 && (
            <>
              {" "}
              ·{" "}
              <a href="https://betterstack.com/docs/uptime/api/list-all-existing-hearbeats/">
                Heartbeat API
              </a>{" "}
              · <Link href="/tools/cron-tester">Test the schedule</Link>
            </>
          )}
          {p.issue === 133 && (
            <>
              {" "}
              ·{" "}
              <a href="https://github.com/openduty/openduty/issues/130">
                Version and storage compatibility work
              </a>
            </>
          )}
        </p>
        <p>{p.review}</p>
        <h2>2. Preview the pilot locally</h2>
        <p>
          Run these examples in an empty directory with jq and curl installed.
          This fictional inventory produces three groups with one item each.
          Keep Webhook for manual setup, leave Staging paused and review API for
          the pilot.
        </p>
        <Code text={preview} />
        <p>{p.manual}</p>
        <h2>3. Create one test check</h2>
        <p>
          Set OPENDUTY to your trusted instance URL and TOKEN to a token with
          management access. Set SERVICE_ID to a test service with paging
          disabled, TARGET to an HTTPS endpoint you control and REGION to an
          existing agent region label. Verify the{" "}
          <a href="https://github.com/openduty/openduty/blob/main/guides/agents.md">
            agent assignment
          </a>{" "}
          before proceeding.
        </p>
        <Code text={create} />
        <p>
          Review the JSON locally. This example expects HTTP 200 every five
          minutes with a ten-second timeout. Adjust those values to match the
          source. Stop if any assertion, credential or routing requirement is
          missing.
        </p>
        <p>
          The next command creates an active check. Run it once and save the
          returned ID as CHECK_ID. If the response is interrupted, check the
          dashboard for the new monitor before retrying.
        </p>
        <Code text={apply} />
        <h2>4. Verify and switch alerts</h2>
        <p>{p.cutover}</p>
        <p>
          Compare the two systems for several scheduled runs. Move the verified
          check to production routing only after testing the intended
          recipients. Keep history and incident records available at the source.
        </p>
        <h2>5. Roll back if results diverge</h2>
        <p>
          Restore alerts in {p.name} first. Confirm CHECK_ID identifies the new
          pilot, then disable it without deleting the results.
        </p>
        <Code text={rollback} />
        <p>
          <Link href="/tools/ssl-checker">Check a public certificate</Link> ·{" "}
          <Link href="/tools/dns-propagation">Compare DNS answers</Link> ·{" "}
          <a href="https://app.openduty.com">Open OpenDuty</a>
        </p>
      </article>
    </main>
  );
}
