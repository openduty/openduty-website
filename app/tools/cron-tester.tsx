"use client";

import {track} from "../track"
import { useState, type FormEvent } from "react";
import "./cron-tester.css";
import { Clock, Activity, Copy } from "lucide-react";
import {
  example,
  maxEvents,
  maxSeconds,
  preview,
  shellExample,
  simulate,
  type Ping,
} from "./cron";

const input =
  "mt-2 block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm";
const button =
  "cursor-pointer rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium hover:border-accent hover:text-accent disabled:opacity-50";
const panel = "rounded-2xl border border-line bg-white p-5 sm:p-7";
const time = (value: string) => value.slice(0, 19).replace("T", " ");
const presets = [
  ["Every 10 minutes", example.expression, "UTC", example.reference],
  ["Weekdays", "0 9 * * 1-5", "UTC", "2026-03-02T08:00:00Z"],
  ["Spring forward", "0 9 * * *", "America/New_York", "2026-03-06T12:00:00Z"],
  ["Fall back", "0 9 * * *", "America/New_York", "2026-10-30T12:00:00Z"],
];

export function CronTester() {
  const [schedule, setSchedule] = useState<ReturnType<typeof preview> | null>(
    () => preview(example.expression, example.timezone, example.reference),
  );
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    track("start","cron")
    const data = new FormData(event.currentTarget);
    const date = String(data.get("reference"));
    const submission = event.nativeEvent as SubmitEvent & {
      agentInvoked?: boolean;
      respondWith?: (p: Promise<unknown>) => void;
    };
    try {
      const result = preview(
        String(data.get("expression")),
        String(data.get("timezone")).trim(),
        date + (date.length === 16 ? ":00Z" : "Z"),
      );
      track("success","cron")
      setSchedule(result);
      setError("");
      if (submission.agentInvoked)
        submission.respondWith?.(Promise.resolve(result));
    } catch (e) {
      const message = e instanceof Error ? e.message : "Check your schedule.";
      setError(message);
      setSchedule(null);
      if (submission.agentInvoked)
        submission.respondWith?.(Promise.resolve({ error: message }));
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(shellExample);
      setCopied("Copied");
    } catch {
      setCopied("Select the code below to copy it manually.");
    }
  }
  return (
    <div className="space-y-6">
      <section className={panel}>
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <Clock size={20} className="text-accent" />
          Schedule preview
        </h2>
        <form
          className="mt-5"
          onSubmit={submit}
          {...{
            toolname: "openduty_cron",
            tooldescription:
              "Preview five scheduled runs and UTC offsets for a cron expression.",
          }}
        >
          <div className="grid gap-4 text-sm font-medium sm:grid-cols-3">
            <label className="min-w-0">
              Cron expression
              <input
                className={input}
                name="expression"
                required
                maxLength={100}
                defaultValue={example.expression}
                {...{
                  toolparamdescription:
                    "Five fields: minute, hour, day of month, month, weekday",
                }}
              />
            </label>
            <label className="min-w-0">
              IANA timezone
              <input
                className={input}
                name="timezone"
                required
                maxLength={80}
                defaultValue="UTC"
                list="zones"
                {...{ toolparamdescription: "IANA zone such as Europe/Rome" }}
              />
            </label>
            <datalist id="zones">
              {[
                "UTC",
                "America/New_York",
                "America/Los_Angeles",
                "Europe/London",
                "Europe/Rome",
                "Asia/Kolkata",
                "Asia/Singapore",
                "Australia/Sydney",
              ].map((zone) => (
                <option key={zone}>{zone}</option>
              ))}
            </datalist>
            <label className="min-w-0">
              Reference time (UTC)
              <input
                className={input}
                type="datetime-local"
                step="1"
                name="reference"
                required
                defaultValue={example.reference.slice(0, 19)}
                {...{ toolparamdescription: "Synthetic UTC date and time" }}
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button className="cursor-pointer rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
              Preview runs
            </button>
            <button
              type="button"
              className={button}
              onClick={(e) => {
                const form = e.currentTarget.form!;
                form.reference.value = new Date().toISOString().slice(0, 19);
                form.requestSubmit();
              }}
            >
              Use current time
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            Try a schedule
            {presets.map(([label, expression, zone, reference]) => (
              <button
                type="button"
                key={label}
                className="cursor-pointer text-accent hover:underline"
                onClick={(e) => {
                  const form = e.currentTarget.form!;
                  form.expression.value = expression;
                  form.timezone.value = zone;
                  form.reference.value = reference.slice(0, 19);
                  form.requestSubmit();
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </form>
        {error && (
          <p className="mt-5 text-red-800" role="alert">
            {error}
          </p>
        )}
        {schedule && (
          <>
            <div className="mt-6 overflow-auto">
              <table
                className="cron-runs w-full whitespace-nowrap text-left text-sm"
              >
                <caption
                  className="pb-3 text-left font-semibold"
                  aria-live="polite"
                >
                  Next five runs · {schedule.metrics.timezone} ·{" "}
                  {schedule.metrics.expression}
                </caption>
                <thead className="bg-sand text-muted">
                  <tr>
                    {["Local time", "Offset", "UTC", "Gap"].map((h) => (
                      <th key={h} className="px-3 py-2 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {schedule.entries.map((row) => (
                    <tr
                      key={row.utc}
                      className="border-b border-line font-mono"
                    >
                      <td data-label="Local time" className="px-3 py-3">
                        {row.local}
                      </td>
                      <td data-label="Offset" className="px-3">
                        {row.offset}
                      </td>
                      <td data-label="UTC" className="px-3">
                        {time(row.utc).slice(0, 16)}
                      </td>
                      <td data-label="Gap" className="px-3">
                        {row.gapSeconds === null
                          ? "—"
                          : row.gapSeconds / 60 + " min"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {schedule.warnings.map((w) => (
              <p
                key={w}
                className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950"
              >
                {w}
              </p>
            ))}
          </>
        )}
      </section>
      {schedule && (
        <Heartbeat
          key={JSON.stringify(schedule.metrics)}
          reference={schedule.metrics.reference}
          gap={schedule.intervalSeconds}
        />
      )}
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Ping from a shell job</h2>
          <button
            className={button + " inline-flex items-center gap-2"}
            onClick={copy}
          >
            <Copy size={15} />
            Copy shell example
          </button>
        </div>
        <p className="my-3 text-sm leading-6 text-muted">
          Set OPENDUTY and TOKEN in the job environment and replace ./backup.sh
          with your command. Keep credentials out of this page.
        </p>
        <p role="status" className="text-sm">
          {copied}
        </p>
        <pre className="overflow-auto rounded-xl bg-ink p-5 text-sm leading-6 text-white">
          <code>{shellExample}</code>
        </pre>
      </section>
    </div>
  );
}

function Heartbeat({
  reference,
  gap,
}: {
  reference: string;
  gap: number | null;
}) {
  const [interval, setIntervalValue] = useState(
    String(gap && gap <= 31536000 ? gap : 600),
  );
  const [grace, setGrace] = useState("120");
  const [limit, setLimit] = useState("");
  const [clock, setClock] = useState(reference);
  const [events, setEvents] = useState<Ping[]>([
    { kind: "success", at: reference },
  ]);
  function reset() {
    setClock(reference);
    setEvents([{ kind: "success", at: reference }]);
  }
  function advance(seconds: number) {
    setClock(new Date(Date.parse(clock) + seconds * 1000).toISOString());
  }
  let result;
  let error;
  try {
    result = simulate(reference, {
      intervalSeconds: Number(interval),
      graceSeconds: grace === "" ? NaN : Number(grace),
      maxDurationSeconds: Number(limit),
      events,
      clock,
    });
  } catch (e) {
    error = e instanceof Error ? e.message : "Check the timings.";
  }
  const next = [result?.deadline, result?.overrunAt]
    .filter((v): v is string => !!v && Date.parse(v) > Date.parse(clock))
    .sort()[0];
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <Activity size={21} className="text-accent" />
          Heartbeat simulator
        </h2>
        <button className={button} onClick={reset}>
          Reset clock
        </button>
      </div>
      <p className="mt-3 text-sm leading-6 text-muted">
        Start with a successful completion at the reference time.{" "}
        {gap && gap <= 31536000
          ? "The initial interval uses the previewed gap."
          : "Choose an interval manually. The 600-second example is independent of this schedule."}{" "}
        All events stay in this browser.
      </p>
      <div className="mt-5 grid gap-4 text-sm font-medium sm:grid-cols-3">
        <label>
          Interval (seconds)
          <input
            type="number"
            min={10}
            max={31536000}
            className={input}
            value={interval}
            onChange={(e) => setIntervalValue(e.target.value)}
          />
        </label>
        <label>
          Grace (seconds)
          <input
            type="number"
            min={0}
            max={31536000}
            className={input}
            value={grace}
            onChange={(e) => setGrace(e.target.value)}
          />
        </label>
        <label>
          Max duration (seconds)
          <input
            type="number"
            min={0}
            max={maxSeconds}
            className={input}
            value={limit}
            placeholder="Optional"
            onChange={(e) => setLimit(e.target.value)}
          />
        </label>
      </div>
      {error && (
        <p className="mt-4 text-red-800" role="alert">
          {error}
        </p>
      )}
      {result && (
        <>
          <div
            className="my-5 grid gap-4 rounded-xl bg-sand p-4 text-sm sm:grid-cols-3"
            aria-live="polite"
          >
            {[
              ["Clock (UTC)", time(clock)],
              ["Completion due (UTC)", time(result.deadline)],
              [
                "First alert (UTC)",
                result.firstAlert ? time(result.firstAlert.at) : "None yet",
              ],
            ].map(([label, value]) => (
              <div key={label}>
                <p className="text-muted">{label}</p>
                <p className="mt-1 font-mono font-semibold">{value}</p>
              </div>
            ))}
            <div className="sm:col-span-3">
              {result.firstAlert && (
                <p>First alert · {result.firstAlert.reason}</p>
              )}
              <p className="font-semibold">
                {result.active.length
                  ? result.active.join(" · ")
                  : result.firstAlert
                    ? "Recovered"
                    : "No active alerts"}
              </p>
              {result.overrunAt && (
                <p>Run time limit · {time(result.overrunAt)} UTC</p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["Advance 1 min", 60],
                ["Advance 10 min", 600],
                ["Advance one interval", Number(interval)],
              ] as const
            ).map(([label, value]) => (
              <button
                key={label}
                className={button}
                onClick={() => advance(value)}
              >
                {label}
              </button>
            ))}
            <button
              className={button}
              disabled={!next}
              onClick={() => setClock(next)}
            >
              Skip to next alert
            </button>
          </div>
          <p className="my-4 text-sm leading-6 text-muted">
            A start keeps the deadline in place. Skip ahead without a finish to
            simulate a missed heartbeat. A failure alerts immediately. Send
            success to recover and set the next deadline.
          </p>
          <div className="flex flex-wrap gap-2">
            {(["start", "success", "failure"] as const).map((kind) => (
              <button
                key={kind}
                disabled={events.length >= maxEvents}
                className={button}
                onClick={() => setEvents([...events, { kind, at: clock }])}
              >
                Send {kind}
              </button>
            ))}
          </div>
          {events.length >= maxEvents && (
            <p>Reset the clock to simulate another {maxEvents} pings.</p>
          )}
          <details className="mt-5 text-sm">
            <summary className="cursor-pointer font-medium">
              Event history ({events.length}{" "}
              {events.length === 1 ? "ping" : "pings"})
            </summary>
            <ol className="mt-2 space-y-1 font-mono">
              {[...events, ...result.alerts]
                .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
                .map((event, i) => (
                  <li key={i}>
                    {time(event.at)} UTC ·{" "}
                    {"kind" in event ? event.kind : event.reason}
                  </li>
                ))}
            </ol>
          </details>
        </>
      )}
    </section>
  );
}
