// Run after npm run build:workers to test the actual published content.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../worker/markdown.mjs";
import { agent } from "../app/agent.mjs";

const get = (path, init) =>
  worker.fetch(new Request("https://openduty.com" + path, init), {
    ASSETS: { fetch: () => new Response("HTML") },
  });
const search = (q) => get("/.well-known/search?q=" + encodeURIComponent(q));

test("search ranks passages from both the homepage and feature list", async () => {
  const response = await search("MCP server");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^text\/markdown/);
  assert.equal(response.headers.get("accept-query"), "text/plain");
  assert.match(
    await response.text(),
    /^# Search results for: "MCP server"\n\n## \[MCP server\]\(https:\/\/openduty.com\/features#platform\)/,
  );
  assert.match(
    await (await search("pricing")).text(),
    /openduty.com\/#pricing/,
  );
  assert.match(
    await (await search("How do I set up on-call schedules?")).text(),
    /Rotations and handoffs/,
  );
});

test("empty, malformed and unmatched queries do not fall through to HTML", async () => {
  assert.equal((await get("/.well-known/search")).status, 400);
  assert.equal((await search("x".repeat(257))).status, 400);
  assert.equal(
    (await get("/.well-known/search", { method: "POST" })).status,
    405,
  );
  const body = await (await search("xyzzy\n\n# <xyzzy>")).text();
  assert.match(body, /No matching pages/);
  assert.doesNotMatch(body, /<xyzzy>|\n# /);
});

test("HTML and Markdown advertise the same endpoint", async () => {
  for (const path of ["/", "/features"]) {
    const html = readFileSync(
      `out${path === "/" ? "/index" : path}.html`,
      "utf8",
    ).split("</head>")[0];
    const response = await get(path, { headers: { Accept: "text/markdown" } });
    assert.equal(response.headers.get("vary"), "Accept");
    const body = await response.text();
    assert.ok(body.startsWith("---\nagent:\n"));
    for (const [key, value] of Object.entries(agent)) {
      assert.ok(html.includes(`name="agent:${key}" content="${value}"`));
      assert.ok(body.includes(`  ${key}: "${value}"`));
    }
  }
});
