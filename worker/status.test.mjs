import test from "node:test";
import assert from "node:assert/strict";
import { status } from "./status.mjs";

const req = new Request("https://openduty.com/api/status");
const env = {
  REGIONAL_PROBES: JSON.stringify([
    { id: "lon", origin: "https://lon.example.com", token: "x".repeat(32) },
    { id: "nyc", origin: "https://nyc.example.com", token: "y".repeat(32) },
  ]),
};
const reply = (id, tool, details, ok = true) =>
  Response.json({
    location: id,
    tool,
    site: "openduty.com",
    ok,
    started_at: new Date().toISOString(),
    details,
  });

test("status reports allowlisted measurements and caches them", async () => {
  let calls = 0,
    stored;
  const cache = {
    match: async () => stored,
    put: async (_, v) => {
      stored = v;
    },
  };
  const read = async (url, opts) => {
    calls++;
    const { tool } = JSON.parse(opts.body);
    const id = url.includes("lon") ? "lon" : "nyc";
    if (id === "nyc" && tool === "http") throw Error("down");
    return tool === "http"
      ? reply(id, tool, { status: 200, ttfb_ms: 120, secret: "no" })
      : reply(id, tool, { days_left: 60 });
  };
  const body = await (await status(req, env, cache, read)).json();
  assert.deepEqual(body.locations[0], {
    id: "lon",
    ok: true,
    status: 200,
    ttfbMs: 120,
    certDays: 60,
    measuredAt: body.locations[0].measuredAt,
  });
  assert.deepEqual(body.locations[1], { id: "nyc", ok: false });
  await status(req, env, cache, read);
  assert.equal(calls, 4);
});

test("status is unavailable without probes or measurements", async () => {
  assert.equal((await status(req, {}, null, fetch)).status, 503);
  const down = async () => {
    throw Error();
  };
  assert.equal((await status(req, env, null, down)).status, 503);
  assert.equal(
    (await status(new Request(req.url + "?x=1"), env, null, down)).status,
    400,
  );
});
