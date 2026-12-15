// The package root also imports the Node-only crontab file reader.
import { CronDate } from "cron-parser/dist/CronDate.js";
import { CronExpressionParser } from "cron-parser/dist/CronExpressionParser.js";

export const shellExample = `#!/bin/sh
: "\${OPENDUTY:?Set the OpenDuty base URL}" "\${TOKEN:?Set the heartbeat token}"
ping_job() { curl -fsS --max-time 10 "$OPENDUTY/ping/$TOKEN$1"; }
ping_job /start
if ./backup.sh; then
  ping_job ""
else
  status=$?
  ping_job /fail
  exit "$status"
fi`;

export type Ping = { kind: "start" | "success" | "failure"; at: string };
export type Simulation = {
  intervalSeconds: number;
  graceSeconds: number;
  maxDurationSeconds?: number;
  events: Ping[];
  clock: string;
};

export const example = {
  expression: "*/10 * * * *",
  timezone: "UTC",
  reference: "2026-03-06T12:00:00Z",
  simulation: {
    intervalSeconds: 600,
    graceSeconds: 120,
    events: [
      { kind: "success", at: "2026-03-06T12:00:00Z" },
      { kind: "start", at: "2026-03-06T12:10:00Z" },
    ],
    clock: "2026-03-06T12:12:00Z",
  },
} satisfies {
  expression: string;
  timezone: string;
  reference: string;
  simulation: Simulation;
};

export const maxEvents = 64;
export const maxSeconds = 604800;
const iso = (ms: number) => new Date(ms).toISOString();
function timestamp(value: string) {
  const ms = Date.parse(value);
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value) ||
    !Number.isFinite(ms) ||
    iso(ms) !== (value.includes(".") ? value : value.replace("Z", ".000Z"))
  )
    throw new Error("Use a valid UTC time such as 2026-03-06T12:00:00Z.");
  return ms;
}

function seconds(label: string, value: number, min: number, max: number) {
  if (!Number.isInteger(value) || value < min || value > max)
    throw new Error(`${label} must be ${min}–${max} whole seconds.`);
  return value * 1000;
}

export function simulate(reference: string, input: Simulation) {
  if (
    !input ||
    Object.keys(input).some(
      (k) =>
        ![
          "intervalSeconds",
          "graceSeconds",
          "maxDurationSeconds",
          "events",
          "clock",
        ].includes(k),
    )
  )
    throw new Error(
      "Use only synthetic heartbeat settings, events and a clock.",
    );
  const interval = seconds("Interval", input.intervalSeconds, 10, 31536000);
  const grace = seconds("Grace", input.graceSeconds, 0, 31536000);
  const limit = seconds(
    "Maximum duration",
    input.maxDurationSeconds === undefined ? 0 : input.maxDurationSeconds,
    0,
    maxSeconds,
  );
  const clock = timestamp(input.clock);
  let cursor = timestamp(reference);
  if (
    clock < cursor ||
    !Array.isArray(input.events) ||
    input.events.length > maxEvents
  )
    throw new Error(
      `Advance the clock from the reference and use at most ${maxEvents} pings.`,
    );
  let deadline = cursor + interval + grace;
  let overrun = Infinity;
  const active = new Set<string>();
  const alerts: { at: string; reason: string }[] = [];
  function alert(at: number, reason: string) {
    if (!active.has(reason)) alerts.push({ at: iso(at), reason });
    active.add(reason);
  }
  function advance(until: number) {
    if (overrun < deadline && overrun <= until)
      alert(overrun, "Running too long");
    if (deadline <= until) alert(deadline, "Missing completion");
    if (overrun >= deadline && overrun <= until)
      alert(overrun, "Running too long");
  }
  for (const event of input.events) {
    if (
      !event ||
      Object.keys(event).some((k) => k !== "at" && k !== "kind") ||
      !["start", "success", "failure"].includes(event.kind)
    )
      throw new Error(
        "Each ping needs a synthetic time and a start, success or failure.",
      );
    const at = timestamp(event.at);
    if (at < cursor || at > clock)
      throw new Error(
        "Order pings from the reference time through the simulated clock.",
      );
    // Process timers before pings at the same instant, including a recovery
    // sent after the UI has already advanced to the alert.
    advance(at);
    cursor = at;
    if (event.kind === "start") {
      overrun = limit ? at + limit : Infinity;
    } else {
      overrun = Infinity;
      active.clear();
      deadline = at + interval + grace;
      if (event.kind === "failure") alert(at, "Reported failure");
    }
  }
  advance(clock);
  return {
    clock: iso(clock),
    deadline: iso(deadline),
    overrunAt: Number.isFinite(overrun) ? iso(overrun) : null,
    firstAlert: alerts[0] ?? null,
    alerts,
    active: [...active],
  };
}

const labels = [
  "Minute (0–59)",
  "Hour (0–23)",
  "Day of month (1–31)",
  "Month (1–12)",
  "Day of week (0–7)",
];
export function preview(
  expression: string,
  timezone: string,
  reference: string,
) {
  const start = timestamp(reference);
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5 || expression.length > 100)
    throw new Error(
      "Use five fields up to 100 characters: minute, hour, day of month, month, day of week.",
    );
  if (!timezone || timezone.length > 80 || /^[+-]/.test(timezone))
    throw new Error("Use an IANA timezone such as Europe/Rome.");
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    throw new Error("Unknown IANA timezone. Try UTC or Europe/Rome.");
  }

  // cron-parser otherwise reads Math.random() even for ordinary cron fields.
  const options = {
    tz: timezone,
    currentDate: new Date(start),
    hashSeed: fields.join(" "),
  };
  let cron;
  try {
    cron = CronExpressionParser.parse(fields.join(" "), options);
  } catch {
    for (const [index, field] of fields.entries()) {
      try {
        CronExpressionParser.parse(
          labels.map((_, i) => (i === index ? field : "*")).join(" "),
          options,
        );
      } catch {
        throw new Error(
          `${labels[index]} is invalid. Check the range and use positive steps.`,
        );
      }
    }
    throw new Error(
      "Check the day and month combination. No valid date matches.",
    );
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  const warnings: string[] = [];
  // Include one extra gap so a Monday–Friday preview also checks the weekend.
  const dates = Array.from({ length: 6 }, () => cron.next());
  const gaps = dates
    .slice(1)
    .map((date, i) => (date.getTime() - dates[i].getTime()) / 1000);
  const entries = dates.slice(0, 5).map((date, i) => {
    const offset = date.getUTCOffset();
    const local = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
    const previous = i
      ? dates[i - 1].getUTCOffset()
      : new CronDate(start, timezone).getUTCOffset();
    const zone = `${offset < 0 ? "-" : "+"}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
    if (previous !== offset)
      warnings.push(
        `By ${local} the offset moves ${offset > previous ? "forward" : "back"} ${Math.abs(offset - previous)} minutes to UTC${zone}. Daylight saving can shift or repeat local times.`,
      );
    return {
      run: i + 1,
      local,
      offset: zone,
      utc: iso(date.getTime()),
      gapSeconds: i ? gaps[i - 1] : null,
    };
  });
  const variable = new Set(gaps).size > 1;
  if (variable)
    warnings.unshift(
      `Variable gaps from ${Math.min(...gaps) / 60} to ${Math.max(...gaps) / 60} minutes. A fixed interval can trigger false alerts.`,
    );
  return {
    metrics: { expression: fields.join(" "), timezone, reference: iso(start) },
    entries,
    warnings,
    intervalSeconds: variable ? null : gaps[0],
    shellExample,
  };
}
