export class InputError extends Error {}

export function instant(value) {
  const match =
    /^(\d{4}-\d\d-\d\d)T([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?Z$/.exec(
      value,
    );
  const ms = Date.parse(value);
  if (
    !match ||
    !Number.isFinite(ms) ||
    !new Date(ms).toISOString().startsWith(match[1])
  )
    throw new InputError("Use a valid UTC time such as 2026-03-10T12:00Z.");
  return ms;
}

function lines(value = "") {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

const escapeHtml = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const md = (value = "") =>
  escapeHtml(value.trim())
    .replace(/([\\|`*_[\]#!~>])/g, "\\$1")
    .replace(/\s*\n\s*/g, " ")
    .replace(/^([-+]|\d+\.) /, "\\$1 ");
export function postmortem(data) {
  const internal = data.audience === "Internal";
  const milestones = [
    ["started", "Started"],
    ["acknowledged", "Acknowledged"],
    ["resolved", "Resolved"],
  ];
  const timeline = milestones
    .filter(([k]) => data[k])
    .map(([k, event]) => ({ ms: instant(data[k]), event }));
  if (timeline.some((row, i) => i > 0 && row.ms < timeline[i - 1].ms))
    throw new InputError(
      "Check the order of start, acknowledgement and resolution.",
    );
  if (internal)
    for (const line of lines(data.timeline)) {
      const [stamp, ...text] = line.split(/\s+/);
      if (!text.length)
        throw new InputError("Add a description after each UTC timeline date.");
      timeline.push({ ms: instant(stamp), event: md(text.join(" ")) });
    }
  timeline.sort((a, b) => a.ms - b.ms);
  const duration = (key) =>
    data.started && data[key]
      ? ((instant(data[key]) - instant(data.started)) / 60000).toFixed(1) +
        " min"
      : "";
  const sections = [
    "# " + (md(data.title) || "Incident postmortem"),
    "Service | Severity | Time to acknowledge | Time to resolve\n---|---|---|---\n" +
      [
        md(data.service),
        md(data.severity),
        duration("acknowledged"),
        duration("resolved"),
      ].join(" | "),
  ];
  function section(title, value) {
    sections.push("## " + title + "\n\n" + md(value));
  }
  section("Summary", data.summary);
  section("Impact", data.impact);
  sections.push(
    "## Timeline (UTC)\n\n" +
      timeline
        .map((row) => "- " + new Date(row.ms).toISOString() + " — " + row.event)
        .join("\n"),
  );
  if (internal) {
    section("Responders", data.responders);
    section("Root cause", data.cause);
    section("What went well", data.well);
    section("What went wrong", data.wrong);
    section("Internal notes", data.notes);
    const actions = lines(data.actions).map((line) => {
      const [task, owner, date, ...rest] = line.split("|").map((p) => p.trim());
      if (!task || !owner || !date || rest.length)
        throw new InputError("Use task | owner | YYYY-MM-DD for each action.");
      instant(date + "T00:00Z");
      return [md(task), md(owner), date].join(" | ");
    });
    sections.push(
      "## Action items\n\nTask | Owner | Due\n---|---|---\n" +
        actions.join("\n"),
    );
  }
  return { markdown: sections.join("\n\n").trimEnd() + "\n" };
}

export const states = [
  "Operational",
  "Maintenance",
  "Degraded",
  "Partial outage",
  "Major outage",
];
export function snapshot({
  title = "",
  components = "",
  maintenance = "",
  updates = "",
  updated,
}) {
  const list = lines(components).map((line) => {
    const [name, state, ...rest] = line.split("|").map((p) => p.trim());
    if (!name || !states.includes(state) || rest.length)
      throw new InputError(
        "Use one component per line with a name and a valid state.",
      );
    return { name, state };
  });
  if (!list.length || !title.trim())
    throw new InputError("Add a page title and at least one component.");
  const status = states[Math.max(...list.map((c) => states.indexOf(c.state)))];
  const stamp = new Date(instant(updated)).toISOString();
  const page = {
    title,
    status,
    updated: stamp,
    components: list,
    maintenance,
    updates,
  };
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${escapeHtml(title)}</title>
<style>body{font:16px/1.6 system-ui;color:#101827;max-width:42rem;margin:5vh auto;padding:1rem;overflow-wrap:anywhere}h1{font-size:1.75rem}strong{display:block;color:#1647b8;background:#eff6ff;padding:1rem;border-radius:.7rem}li{display:flex;justify-content:space-between;gap:1rem;padding:1rem 0;border-bottom:1px solid #ddd}ul{padding:0}p{white-space:pre-wrap}small{color:#475569}</style>
<main><h1>${escapeHtml(title)}</h1><strong>${status}</strong><ul>${list.map((c) => "<li>" + escapeHtml(c.name) + "<b>" + c.state + "</b></li>").join("")}</ul>
${maintenance ? "<h2>Maintenance</h2><p>" + escapeHtml(maintenance) + "</p>" : ""}
${updates ? "<h2>Incident updates</h2><p>" + escapeHtml(updates) + "</p>" : ""}
<small>Static snapshot · Last updated <time>${stamp}</time></small></main></html>`;
  return { page, html };
}

export function slo({ target, windowDays, elapsedDays, downtimeMinutes }) {
  if (!(target > 0 && target < 100))
    throw new InputError("Choose an availability target above 0% and below 100%.");
  if (!(windowDays >= 1))
    throw new InputError("The SLO window must be at least one day.");
  if (!(elapsedDays > 0 && elapsedDays <= windowDays))
    throw new InputError("Days elapsed must be above 0 and no more than the window.");
  const budget = (windowDays * 1440 * (100 - target)) / 100;
  const remaining = budget - downtimeMinutes;
  const burnRate = downtimeMinutes / budget / (elapsedDays / windowDays);
  const projected = (downtimeMinutes / elapsedDays) * windowDays;
  const round = (n) => +n.toFixed(2);
  return {
    metrics: {
      downtimeBudgetMinutes: round(budget),
      downtimeMinutes: round(downtimeMinutes),
      remainingMinutes: round(remaining),
      budgetUsed: round((downtimeMinutes / budget) * 100) + "%",
      burnRate: round(burnRate),
      projectedDowntimeMinutes: round(projected),
      status:
        remaining < 0
          ? "Overrun"
          : burnRate > 1
            ? "Burning faster than the budget allows"
            : "On track",
    },
    note: "A burn rate of 1 spends the budget exactly at the end of the window. Above 1 the budget runs out early. Zero means no downtime so far.",
  };
}
