import Link from "next/link";
import { canonical } from "../../seo";
import { Tutorial } from "../article";
const path = "/guides/examples";
const title = "Copy-paste examples";
const description =
  "Short recipes for heartbeats, scheduled jobs and multi-region checks. Replace the placeholder variables with your own values.";
export const metadata = {
  ...canonical(path),
  title: title + " | OpenDuty",
  description,
};
const recipes: [string, React.ReactNode, string][] = [
  [
    "Ping a job when it finishes",
    <>
      Create a heartbeat, save its secret ping URL and call it as the last step
      of the job. OpenDuty pages you if no ping arrives before the interval
      plus grace.
    </>,
    `# crontab: every night at 02:00
0 2 * * * /opt/backup.sh && curl -fsS "$OPENDUTY_PING_URL"`,
  ],
  [
    "Report a failure with evidence",
    <>
      A <code>/fail</code> ping pages immediately. The request body, up to 10
      KB, is stored as redacted evidence.
    </>,
    `./backup.sh > backup.log 2>&1 \\
  && curl -fsS "$OPENDUTY_PING_URL" \\
  || curl -fsS --data-binary @backup.log "$OPENDUTY_PING_URL/fail"`,
  ],
  [
    "Catch a job that hangs",
    <>
      Send <code>/start</code> first and set a maximum duration on the
      heartbeat. A run that is still going after that time raises an incident.
    </>,
    `curl -fsS "$OPENDUTY_PING_URL/start"
./import.sh
curl -fsS "$OPENDUTY_PING_URL"`,
  ],
  [
    "Create a heartbeat from the API",
    <>
      Use an API token with access to the service. The response contains the
      ping URL once, so store it straight away.
    </>,
    `curl -X POST "$OPENDUTY/api/v1/heartbeats" \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{"service_id":"...","name":"nightly-backup","interval_seconds":86400,"grace_seconds":900,"max_duration_seconds":3600}'`,
  ],
  [
    "Check a certificate from three locations",
    <>
      The free tools API needs no account. Send a bare public domain and the
      locations to use. The response compares the trust result per location.
    </>,
    `curl https://openduty.com/api/tools/tls \\
  -H 'Content-Type: application/json' \\
  -d '{"site":"example.com","regions":["lon","nyc","tyo"]}'`,
  ],
  [
    "Compare DNS answers across locations",
    <>
      Each location resolves the name with its own resolver. Different answers
      can be legitimate for geo-routed or recently changed records.
    </>,
    `curl https://openduty.com/api/tools/propagation \\
  -H 'Content-Type: application/json' \\
  -d '{"site":"example.com","regions":["lon","nyc","tyo"]}'`,
  ],
];
export default function Guide() {
  return (
    <Tutorial {...{ path, title, description }}>
      <p>
        The ping URL is a secret. Keep it in an environment variable or your CI
        secret store, never in a repository. Run an example once and confirm
        that <b>Last ping</b> updates in OpenDuty.
      </p>
      {recipes.map(([name, text, code]) => (
        <section key={name} className="space-y-3">
          <h2>{name}</h2>
          <p>{text}</p>
          <pre className="overflow-auto rounded-xl bg-ink p-4 text-sm leading-6 text-white">
            {code}
          </pre>
        </section>
      ))}
      <h2>More</h2>
      <p>
        Run these jobs from GitHub Actions with{" "}
        <Link href="/guides/monitor-github-actions-schedules">
          the heartbeat action
        </Link>
        , preview a schedule in the{" "}
        <Link href="/tools/cron-tester">cron and heartbeat tester</Link> or call
        every free tool through the{" "}
        <Link href="/tools/agents">API and MCP</Link>.
      </p>
    </Tutorial>
  );
}
