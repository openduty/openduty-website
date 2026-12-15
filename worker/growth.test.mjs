import test from "node:test";
import assert from "node:assert/strict";
import worker from "./index.mjs";
import { summarize, readShared } from "../app/tools/shared-report.mjs";
import { uptimeBadge } from "../app/tools/badge.mjs";

const site = "https://openduty.com";
const limit = { limit: async () => ({ success: true }) };
function send(path, data, points, headers = {}) {
  const env = {
    CHECK_LIMIT: limit,
    EVENT_LIMIT: limit,
    TOOL_USAGE: { writeDataPoint: (p) => points.push(p) },
  };
  return worker.fetch(
    new Request(site + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(data),
    }),
    env,
  );
}
test("share preview omits host by default, raw data, headers, links, screenshots and secrets", () => {
  const source = {
    host: "example.com",
    headers: { location: "https://private" },
    status: 200,
    image: "encoded",
    metrics: {
      requests: 3,
      unexpected: "sensitive",
      site: "other.example",
      domain: "secret.example",
    },
    speed: { rows: [{ name: "private.js" }], loadMs: 99 },
  };
  const checked = new Date().toISOString();
  const data = summarize(source, checked, false);
  assert.deepEqual(data, { status: 200, checked, requests: 1, pageLoadMs: 99 });
  assert.equal(summarize(source, checked, true).domain, "example.com");
  const hash = (v) => "#report=" + encodeURIComponent(JSON.stringify(v));
  assert.deepEqual(readShared(hash(data)), data);
  for (const value of [
    null,
    {},
    { ...data, domain: "<script>" },
    { ...data, unexpected: "bad" },
  ])
    assert.equal(readShared(hash(value)), null);
  assert.equal(readShared("#report=%bad"), null);
});
test("badge API, SVG asset and MCP export the same static measurement", async () => {
  const args = { availability: 99.998, period: "30d" };
  const badge = uptimeBadge(args);
  assert.equal((await send("/api/tools/badge", args, [])).status, 200);
  const mcp = await (
    await send(
      "/mcp",
      {
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "badge", arguments: args },
      },
      [],
    )
  ).json();
  assert.deepEqual(mcp.result.structuredContent, badge);
  const image = await worker.fetch(new Request(badge.url), {});
  assert.equal(image.headers.get("content-type"), "image/svg+xml");
  assert.equal(await image.text(), badge.svg);
  assert.match(badge.svg, /static/);
  assert.equal(
    (await worker.fetch(new Request(site + "/badges/uptime/7d/101.svg"), {}))
      .status,
    404,
  );
  for (const bad of [
    { availability: 101 },
    { period: '"><script>' },
    { availability: -1 },
    { availability: 0.0000001 },
  ])
    assert.throws(() => uptimeBadge({ ...args, ...bad }));
});
test("conversion counts never contain drafts, targets or visitor identifiers", async () => {
  const points = [];
  const headers = { Origin: site };
  const data = { title: "private incident", notes: "secret" };
  await send("/api/tools/postmortem", data, points);
  await send(
    "/mcp",
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "postmortem", arguments: data },
    },
    points,
  );
  await send("/api/tools", { ...data, tool: "postmortem" }, points, headers);
  await send("/api/tools", { ...data, tool: "postmortem" }, points, {
    ...headers,
    "x-od-private": "1",
  });
  const event = { event: "export", tool: "postmortem" };
  assert.equal((await send("/api/events", event, points, headers)).status, 204);
  assert.equal((await send("/api/events", event, points)).status, 403);
  for (const bad of [
    { ...event, domain: "example.com" },
    { ...event, event: "other" },
    { ...event, tool: "secret" },
  ])
    assert.equal((await send("/api/events", bad, points, headers)).status, 400);
  const expected = ["api", "mcp", "browser"].flatMap((channel) =>
    ["start", "success"].map((e) => [channel, "postmortem", e]),
  );
  expected.push(["browser", "postmortem", "export"]);
  assert.deepEqual(
    points,
    expected.map((blobs) => ({ indexes: ["postmortem"], blobs, doubles: [1] })),
  );
});

test("event delivery reports missing or failed analytics bindings", async () => {
  for (const binding of [
    undefined,
    {
      writeDataPoint() {
        throw Error();
      },
    },
  ]) {
    const response = await worker.fetch(
      new Request(site + "/api/events", {
        method: "POST",
        headers: { Origin: site, "Content-Type": "application/json" },
        body: JSON.stringify({ event: "export", tool: "badge" }),
      }),
      { TOOL_USAGE: binding },
    );
    assert.equal(response.status, 503);
  }
});
