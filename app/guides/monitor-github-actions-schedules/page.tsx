import Link from "next/link";
import { canonical } from "../../seo";
import { Tutorial } from "../article";
const path = "/guides/monitor-github-actions-schedules";
const title = "Why GitHub Actions schedules miss runs, and how to catch it";
const description =
  "A scheduled workflow can start late, be dropped or stop without any error. Add an OpenDuty heartbeat so a missed run pages you.";
const action = "https://github.com/marketplace/actions/openduty-heartbeat";
export const metadata = {
  ...canonical(path),
  title: title + " | OpenDuty",
  description,
};
const workflow = `on:
  schedule:
    - cron: "0 2 * * *"
jobs:
  backup:
    runs-on: ubuntu-latest
    steps:
      - uses: openduty/heartbeat-action@v1.0.0
        continue-on-error: true
        with:
          ping-url: \${{ secrets.OPENDUTY_PING_URL }}
          status: start
      - uses: actions/checkout@v4
      - run: ./backup.sh
      - uses: openduty/heartbeat-action@v1.0.0
        if: always()
        with:
          ping-url: \${{ secrets.OPENDUTY_PING_URL }}
          status: \${{ job.status }}`;
export default function Guide() {
  return (
    <Tutorial {...{ path, title, description }}>
      <h2>Scheduled workflows are not guaranteed to run</h2>
      <p>
        Many teams run backups, imports and reports from a{" "}
        <code>schedule</code> trigger. GitHub documents several ways in which
        such a run can be late or absent:
      </p>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          The schedule event can be delayed during periods of high load, such
          as the start of every hour. If the load is high enough, queued jobs
          may be dropped.
        </li>
        <li>
          In a public repository, scheduled workflows are disabled
          automatically after 60 days without repository activity.
        </li>
        <li>
          They run only on the latest commit of the default branch, and the
          shortest interval is five minutes.
        </li>
      </ul>
      <p>
        None of these produces a failed run. Nothing starts, so there is
        nothing to show a red cross, and the first sign is often a missing
        backup. Read the{" "}
        <a href="https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule">
          GitHub documentation on the schedule event
        </a>{" "}
        for the current rules.
      </p>
      <h2>Alert on silence, not only on failure</h2>
      <p>
        A heartbeat reverses the question. The job reports to OpenDuty when it
        starts and when it finishes. If no finishing ping arrives before the
        interval plus a grace period, OpenDuty pages you. That covers a dropped
        run, a disabled schedule, a runner that disappears and a job that hangs.
      </p>
      <h2>Add the OpenDuty Heartbeat action</h2>
      <p>
        <a href={action}>OpenDuty Heartbeat</a> is published in the GitHub
        Marketplace. Create a heartbeat in OpenDuty, set the interval to match
        your schedule (86400 seconds for a daily job) and allow enough grace for
        queue delays. Save the secret ping URL as the Actions secret{" "}
        <code>OPENDUTY_PING_URL</code>, then wrap your work:
      </p>
      <pre className="overflow-auto rounded-xl bg-ink p-4 text-sm text-white">
        {workflow}
      </pre>
      <p>
        A failed start ping does not block the job. A failed or cancelled run
        reports immediately and includes a link to the run. Pin the action to a
        commit SHA if you want to review updates first.
      </p>
      <h2>Or let OpenDuty start the workflow</h2>
      <p>
        If you run OpenDuty yourself, it can also be the scheduler. Instead of a
        GitHub <code>schedule</code> trigger, give the workflow a{" "}
        <code>workflow_dispatch</code> trigger and create the schedule under{" "}
        <b>Heartbeats</b>. OpenDuty stores each due time in PostgreSQL and calls
        GitHub&rsquo;s workflow dispatch API with a token limited to one
        repository. A slot that is not accepted in time opens a missed-run
        incident. A short GitHub outage retries and an ambiguous dispatch is
        flagged for review, rather than being silently lost.
      </p>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          Cron fields use an IANA timezone, and the next run can be previewed
          before you create the schedule.
        </li>
        <li>
          <b>Run now</b> dispatches a real job without changing the next
          scheduled time, and the history links each run to GitHub.
        </li>
        <li>
          The same heartbeat action reports start, success and failure.
          Missed starts, overruns and failures open an incident on the service.
        </li>
      </ul>
      <p>
        Remove any GitHub cron trigger for the same workload first, or it will
        run twice. An operator must install a GitHub App with{" "}
        <b>Actions: Read and write</b> on the repositories and approve each
        workflow in the server configuration. Dispatching does not make GitHub
        faster: it still queues the job and supplies the runner, so keep the
        heartbeat check.
      </p>
      <h2>Choose the interval and grace</h2>
      <p>
        Because GitHub may start the run late, allow for it. For an hourly job
        that usually starts within ten minutes, an interval of 3600 seconds
        and a grace of 900 seconds avoids false alarms. Use{" "}
        <Link href="/tools/cron-tester">the cron and heartbeat tester</Link> to
        see when a deadline would fire. Set a maximum duration to catch runs that
        start but never finish.
      </p>
      <h2>Verify it before you rely on it</h2>
      <p>
        Run the workflow once and confirm that <b>Last ping</b> and{" "}
        <b>Last run</b> update in OpenDuty. Then disable the schedule for one
        interval and confirm that you are paged. Avoid overlapping runs on one
        heartbeat, because they share a single start time.
      </p>
    </Tutorial>
  );
}
