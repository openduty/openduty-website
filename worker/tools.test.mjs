import test from "node:test";
import assert from "node:assert/strict";
import worker from "./index.mjs";
import { inspectFile, calculate } from "./diagnostics.mjs";
import catalog from "../app/tools/catalog.json" with { type: "json" };

const limit = { limit: async () => ({ success: true }) };
function call(path, body, headers = {}) {
  return worker.fetch(
    new Request(
      "https://openduty.com" + path,
      body
        ? {
            method: "POST",
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              ...headers,
            },
            body: JSON.stringify(body),
          }
        : {},
    ),
    { CHECK_LIMIT: limit, SITE_LIMIT: limit },
  );
}
test("every page has a corresponding API and MCP tool", async () => {
  const api = await (await call("/tools/openapi.json")).json();
  const list = await (
    await call("/mcp", { jsonrpc: "2.0", id: 1, method: "tools/list" })
  ).json();
  assert.equal(new Set(catalog.map((t) => t.slug)).size, catalog.length);
  assert.deepEqual(
    list.result.tools.map((t) => t.name),
    catalog.map((t) => t.id),
  );
  for (const tool of list.result.tools)
    assert.deepEqual(
      api.paths["/api/tools/" + tool.name].post.requestBody.content[
        "application/json"
      ].schema,
      tool.inputSchema,
    );
});
test("MCP negotiation, notifications and tool results", async () => {
  const rpc = (method, params) =>
    call("/mcp", { jsonrpc: "2.0", id: 1, method, params }).then((r) =>
      r.json(),
    );
  const init = await rpc("initialize", { protocolVersion: "2025-06-18" });
  assert.equal(init.result.protocolVersion, "2025-06-18");
  assert.equal(
    (
      await call("/mcp", {
        jsonrpc: "2.0",
        method: "notifications/initialized",
      })
    ).status,
    202,
  );
  const input = { minutes: 30, labor: 100, revenue: 200 };
  const result = await rpc("tools/call", { name: "cost", arguments: input });
  assert.equal(result.result.structuredContent.metrics.totalCost, 150);
  assert.deepEqual(
    await (await call("/api/tools/cost", input)).json(),
    result.result.structuredContent,
  );
  assert.equal(
    (await rpc("tools/call", { name: "sla", arguments: { target: 101 } }))
      .result.isError,
    true,
  );
  assert.equal(
    (await rpc("tools/call", { name: "missing" })).error.code,
    -32602,
  );
});
test("accepts non-browser API calls but rejects unrelated browser origins", async () => {
  assert.equal((await call("/api/tools/sla", { target: 99.9 })).status, 200);
  assert.equal(
    (
      await call(
        "/api/tools/sla",
        { target: 99.9 },
        { origin: "https://other.example" },
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await call("/api/tools/screenshot", {
        site: "example.com",
        device: "unknown",
      })
    ).status,
    400,
  );
});
test("calculators handle zero downtime and invalid schedules", () => {
  assert.equal(
    calculate({ tool: "sla", target: 100 }).entries[0].allowedDowntimeSeconds,
    0,
  );
  assert.equal(
    calculate({ tool: "sla", target: 99.9 }).entries[2].minutes,
    43.2,
  );
  assert.throws(() => calculate({ tool: "cron", expression: "invalid" }));
  const rows = calculate({ tool: "cron", expression: "*/15 * * * *" }).entries;
  assert.equal(rows.length, 5);
  assert.equal(Date.parse(rows[1].utc) - Date.parse(rows[0].utc), 900000);
});
test("file checks handle malformed XML, relative locations and missing agents", () => {
  assert.throws(() => inspectFile("sitemap", "<urlset>"));
  assert.throws(() => inspectFile("sitemap", "<!DOCTYPE urlset><urlset/>"));
  assert.equal(
    inspectFile("sitemap", "<urlset><url><loc>/</loc></url></urlset>").metrics
      .invalid,
    1,
  );
  assert.equal(
    inspectFile("robots", "Allow: /\nUser-agent: *\nDisallow: /api/").metrics
      .issues,
    1,
  );
});
test("redirects stop on loops and omit URL queries", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) =>
    url.startsWith("https://cloudflare-dns.com/")
      ? Response.json({
          Status: 0,
          Answer: [{ type: 1, data: "1.1.1.1", TTL: 50 }],
        })
      : new Response(null, {
          status: 302,
          headers: { Location: "/login?private=1" },
        }),
  );
  const data = await (
    await call("/api/tools/redirects", { site: "example.com" })
  ).json();
  assert.equal(data.metrics.result, "Redirect loop");
  assert.equal(data.entries[1].url, "https://example.com/login");
});
