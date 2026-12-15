import test from "node:test";
import assert from "node:assert/strict";
import { preview, simulate, example, maxEvents } from "../app/tools/cron.ts";
import worker from "./index.mjs";

const { reference, simulation } = example;

test("the initial cron preview prerenders without runtime randomness", (t) => {
  const random = t.mock.method(Math, "random");
  const result = preview(example.expression, example.timezone, reference);
  assert.equal(result.entries.length, 5);
  assert.equal(random.mock.callCount(), 0);
});

const at = (minute) => `2026-03-06T12:${String(minute).padStart(2, "0")}:00Z`;
const ping = (kind, minute) => ({ kind, at: at(minute) });
const replay = (minute, extra = [], settings = {}) =>
  simulate(reference, {
    ...simulation,
    events: [...simulation.events, ...extra],
    clock: at(minute),
    ...settings,
  });

test("a start preserves the previous completion deadline, then a late success recovers", () => {
  const running = replay(10);
  assert.equal(running.deadline, "2026-03-06T12:12:00.000Z");
  assert.equal(running.firstAlert, null);
  const missed = replay(12);
  assert.equal(missed.firstAlert.at, running.deadline);
  assert.deepEqual(missed.active, ["Missing completion"]);
  const recovered = replay(13, [ping("success", 13)]);
  assert.deepEqual(recovered.active, []);
  assert.deepEqual(recovered.firstAlert, missed.firstAlert);
  assert.equal(recovered.deadline, "2026-03-06T12:25:00.000Z");
});

test("failure pages immediately and a finish clears a runtime alert", () => {
  const failed = replay(11, [ping("failure", 11)]);
  assert.deepEqual(failed.firstAlert, {
    reason: "Reported failure",
    at: "2026-03-06T12:11:00.000Z",
  });
  const limit = { maxDurationSeconds: 30 };
  const slow = replay(12, [], limit);
  assert.equal(slow.firstAlert.at, "2026-03-06T12:10:30.000Z");
  assert.deepEqual(slow.active, ["Running too long", "Missing completion"]);
  const finished = replay(11, [ping("failure", 11)], limit);
  assert.deepEqual(finished.active, ["Reported failure"]);
  assert.equal(finished.overrunAt, null);
  assert.deepEqual(
    replay(12, [ping("failure", 11), ping("success", 12)], limit).active,
    [],
  );
  assert.equal(replay(11, [], { ...limit, events: [] }).firstAlert, null);
});

test("weekday previews include the gap after Friday even when the preview starts Monday", () => {
  const result = preview("0 9 * * 1-5", "UTC", "2026-03-02T08:00:00Z");
  assert.equal(result.entries.length, 5);
  assert.equal(result.intervalSeconds, null);
  assert.match(result.warnings[0], /Variable gaps.*4320/);
});

test("daily runs keep wall time across spring and fall offset changes", () => {
  for (const [ref, date, hours, offset, direction] of [
    [reference, "2026-03-08", 23, "-04:00", "forward"],
    ["2026-10-30T12:00:00Z", "2026-11-01", 25, "-05:00", "back"],
  ]) {
    const result = preview("0 9 * * *", "America/New_York", ref);
    const run = result.entries[2];
    assert.equal(run.local, date + " 09:00");
    assert.equal(run.offset, offset);
    assert.equal(run.gapSeconds, hours * 3600);
    assert.ok(
      result.warnings.some((w) => w.includes(date) && w.includes(direction)),
    );
  }
});

test("invalid fields, dates, timezones and non-synthetic simulation keys are rejected", () => {
  assert.throws(() => preview("5 25 * * *", "UTC", reference), /Hour/);
  assert.throws(
    () => preview("5 4 * * *", "Unknown/Zone", reference),
    /timezone/,
  );
  assert.throws(
    () => preview("5 4 * * *", "UTC", "2026-02-30T00:00:00Z"),
    /valid UTC/,
  );
  for (const invalid of [
    { maxDurationSeconds: 604801 },
    { intervalSeconds: 9 },
    { graceSeconds: -1 },
    { events: [ping("start", 9), ping("success", 5)] },
    { events: [ping("start", 15)] },
    { events: Array(maxEvents + 1).fill(ping("start", 1)) },
    { events: [{ ...ping("start", 1), token: "invalid" }] },
    { url: "https://example.org/" },
  ])
    assert.throws(() => replay(12, [], invalid));
});

async function call(path, body) {
  const response = await worker.fetch(
    new Request(
      "https://openduty.com" + path,
      body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        : {},
    ),
    { CHECK_LIMIT: { limit: async () => ({ success: true }) } },
  );
  return response.json();
}
test("REST and MCP share the browser calculation, sample, and validation, with legacy output preserved", async () => {
  const schema = (await call("/api/tools")).tools.find(
    (t) => t.id === "cron",
  ).inputSchema;
  assert.deepEqual(schema.examples[0], example);
  const rpc = (args) =>
    call("/mcp", {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "cron", arguments: args },
    });
  const rest = await call("/api/tools/cron", example);
  assert.deepEqual(rest.simulation, replay(12));
  assert.deepEqual(
    rest.entries,
    preview(example.expression, "UTC", reference).entries,
  );
  assert.match(rest.shellExample, /\$TOKEN\/start|ping_job \/start/);
  assert.deepEqual((await rpc(example)).result.structuredContent, rest);
  const legacy = await call("/api/tools/cron", {
    expression: example.expression,
  });
  assert.deepEqual(Object.keys(legacy), ["metrics", "entries"]);
  assert.deepEqual(Object.keys(legacy.entries[0]), ["run", "utc"]);
  for (const invalid of [
    { ...example, reference: undefined },
    { ...example, simulation: { ...simulation, token: "invalid" } },
  ]) {
    const error = await call("/api/tools/cron", invalid);
    assert.ok(error.error);
    const result = (await rpc(invalid)).result;
    assert.equal(result.isError, true);
    assert.deepEqual(result.structuredContent, error);
  }
});
