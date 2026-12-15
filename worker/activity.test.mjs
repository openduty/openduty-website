import test from "node:test";
import assert from "node:assert/strict";
import { activity } from "./activity.mjs";
import worker from "./index.mjs";

const url = "https://openduty.com/api/activity";
const req = new Request(url, { headers: { Authorization: "untrusted" } });
const env = { ACTIVITY_TOKEN: "test" };
const sample = {
  checks24h: 20,
  enabledMonitors: 0,
  measuredAt: new Date().toISOString(),
};
test("public activity only returns recent, allowlisted totals", async () => {
  let reads = 0,
    stored;
  const cache = {
    match: async () => stored,
    put: async (_, v) => {
      stored = v;
    },
  };
  const read = async (target, opts) => {
    reads++;
    assert.equal(target, "https://app.openduty.com/_stats/activity");
    assert.deepEqual(opts.headers, { Authorization: "Bearer test" });
    assert.equal(opts.redirect, "manual");
    return Response.json({
      ...sample,
      total: 4,
      customers: 5,
      email: "private",
    });
  };
  for (let i = 0; i < 2; i++)
    assert.deepEqual(
      await (await activity(req, env, cache, read)).json(),
      sample,
    );
  assert.equal(reads, 1);
});
test("no caller-selected inputs, false zeros or provider details", async () => {
  assert.equal(
    (await worker.fetch(new Request(url + "?org=1"), env)).status,
    400,
  );
  assert.equal(
    (await worker.fetch(new Request(url, { method: "POST" }), env)).status,
    405,
  );
  assert.equal((await worker.fetch(req, {})).status, 503);
  for (const result of [
    Response.redirect("https://example.org"),
    Response.json({ ...sample, checks24h: -1 }),
    Response.json({ ...sample, measuredAt: "2020-01-01" }),
    Response.json({ error: "private" }),
  ]) {
    const res = await activity(req, env, null, async () => result);
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { error: "Activity unavailable" });
  }
});
