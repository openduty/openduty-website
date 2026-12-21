import test from "node:test";
import assert from "node:assert/strict";
import { reporter } from "./reporter.mjs";
import worker from "./index.mjs";

const service = {
  service: "google",
  name: "Google <script>",
  status: "operational",
  checked_at: new Date().toISOString(),
  check_interval_seconds: 120,
  uptime_24h: 1,
  uptime_30d: 0.9999,
  regions: [
    {
      id: "lon",
      name: "London",
      status: "up",
      checked_at: new Date().toISOString(),
      http_status: 200,
      latency_ms: 41,
    },
  ],
  days_90: [{ date: "2026-12-20", status: "operational" }],
  official_status_url: "https://status.search.google.com/",
  methodology_url: "https://openduty.com/status/methodology",
};
const request = (path, headers) =>
  new Request("https://openduty.com" + path, { headers });
const route = "/api/public/reporter";
test("HTML and JSON share the public cache and never forward visitor credentials", async () => {
  const cache = new Map();
  const storage = {
    match: async (k) => cache.get(k.url)?.clone(),
    put: async (k, v) => cache.set(k.url, v),
  };
  let calls = 0;
  const get = (path, headers) =>
    reporter(
      request(path, headers),
      async (url, init) => {
        calls++;
        assert.equal(url, "https://app.openduty.com" + route + ".json");
        assert.equal(init.headers, undefined);
        assert.equal(init.redirect, "manual");
        return Response.json({ services: [service] });
      },
      storage,
    );
  for (const path of ["/status", "/status/embed"]) {
    const body = await (await get(path, { Cookie: "private" })).text();
    assert.match(body, /Google &lt;script&gt;/);
    assert.doesNotMatch(body, /<script/i);
    assert.match(body, /href="\/status\/google"/);
  }
  const res = await get(route + ".json");
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  assert.equal(res.headers.get("cache-control"), "public, max-age=60");
  assert.deepEqual(await res.json(), { services: [service] });
  assert.equal(
    (await get(route + ".json", { "If-None-Match": res.headers.get("etag") }))
      .status,
    304,
  );
  assert.equal(calls, 1);
});
test("detail shows real observations and marks stale service status unknown", async () => {
  const res = await reporter(
    request("/status/google"),
    async () =>
      Response.json({ ...service, checked_at: "2001-01-01T00:00:00Z" }),
    null,
  );
  const html = await res.text();
  for (const value of [
    "unknown",
    "London",
    "41 ms",
    "99.990%",
    "2026-12-20",
    "https://openduty.com/status/google",
  ])
    assert.ok(html.includes(value), value);
});
test("unknown routes, outages and methodology", async () => {
  assert.equal(
    (await worker.fetch(request("/status/methodology"), {})).status,
    200,
  );
  assert.equal((await worker.fetch(request("/status/a/b"), {})).status, 404);
  assert.equal(
    (
      await worker.fetch(
        new Request(request(route + ".json"), { method: "POST" }),
        {},
      )
    ).status,
    405,
  );
  for (const path of ["/status", route + ".json"]) {
    const res = await reporter(
      request(path),
      async () => new Response(null, { status: 404 }),
      null,
    );
    assert.equal(res.status, 503);
    assert.equal(res.headers.get("cache-control"), "no-store");
  }
});
