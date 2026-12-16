import test from "node:test";
import assert from "node:assert/strict";
import worker from "./index.mjs";
import { postmortem, snapshot } from "../app/tools/planning.mjs";

const site = "example.com",
  updated = "2026-03-10T12:00Z";
const regions = ["east", "west", "south"];
const token = "a".repeat(32);
const probes = regions.map((id) => ({
  id,
  token,
  origin: "https://" + id + ".invalid",
  typedDNS: true,
}));
const limit = { limit: async () => ({ success: true }) };
const env = {
  CHECK_LIMIT: limit,
  SITE_LIMIT: limit,
  REGIONAL_PROBES: JSON.stringify(probes),
};
function call(path, body, bindings = env) {
  return worker.fetch(
    new Request(
      "https://openduty.com/" + path,
      body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        : {},
    ),
    bindings,
  );
}
async function parity(name, args) {
  const rest = await call("api/tools/" + name, args);
  assert.equal(rest.status, 200);
  const data = await rest.json();
  const rpc = await call("mcp", {
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name, arguments: args },
  });
  assert.deepEqual((await rpc.json()).result.structuredContent, data);
  return data;
}
test("public reports exclude private fields and order milestones", async () => {
  const input = {
    started: updated,
    resolved: "2026-03-10T12:23Z",
    service: "A|B<script>",
    responders: "Sam",
    actions: "Fix | Sam | 2026-03-20",
    timeline: "2026-03-10T12:15Z Second\n2026-03-10T12:10Z First",
    notes: "Secret",
  };
  const { markdown } = await parity("postmortem", input);
  assert.doesNotMatch(markdown, /Sam|Secret|Second|<script>/);
  assert.match(markdown, /23\.0 min/);
  assert.ok(markdown.includes("A\\|B"));
  const report = postmortem({ ...input, audience: "Internal" }).markdown;
  assert.match(report, /First[\s\S]*Second[\s\S]*Sam/);
  assert.throws(() => postmortem({ ...input, resolved: "2026-03-10T11:00Z" }));
  assert.throws(() => postmortem({ started: "2026-02-31T12:00Z" }));
});
test("offline snapshots choose the worst state and escape HTML", async () => {
  const input = {
    title: "<img src=x>",
    components: "API | Major outage\nDocs | Maintenance",
    updates: "<script>alert(1)</script>",
    updated,
  };
  const { html, page } = await parity("statuspage", input);
  assert.equal(page.status, "Major outage");
  assert.doesNotMatch(html, /<script|<img|https?:\/\//);
  assert.equal(
    snapshot({ ...input, components: "API | Operational", updates: "Resolved" })
      .page.status,
    "Operational",
  );
  assert.throws(() => snapshot({ ...input, components: "API | Wrong" }));
});
test("only operator IDs can be selected and discovery hides credentials", async () => {
  const discovery = await (await call("api/tools/locations")).json();
  assert.deepEqual(
    discovery.locations,
    regions.map((id) => ({ id, typedDNS: true })),
  );
  for (const ids of [
    [],
    ["east", "east"],
    ["https://example.com"],
    "west",
    [1],
  ]) {
    assert.equal(
      (await call("api/tools/tls", { site, regions: ids })).status,
      400,
    );
  }
  assert.equal(
    (await call("api/tools/propagation", { site, record: "A" })).status,
    400,
  );
  assert.equal(
    (
      await call(
        "api/tools/propagation",
        { site, regions, resolver: "google", record: "A" },
        {
          ...env,
          REGIONAL_PROBES: JSON.stringify(
            probes.map((p) => ({ ...p, typedDNS: false })),
          ),
        },
      )
    ).status,
    400,
  );
});
function fake(t, measure) {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const location = new URL(url).hostname.split(".")[0];
    const input = JSON.parse(options.body);
    assert.equal(options.headers.Authorization, "Bearer " + token);
    assert.equal(options.redirect, "manual");
    return Response.json({
      location,
      ...input,
      started_at: updated,
      ok: true,
      total_ms: 55,
      ...measure(location),
    });
  });
}
test("regional DNS compares sets independently of TTL and preserves partial results", async (t) => {
  fake(t, (id) => {
    if (id === "south") throw Error("offline");
    return {
      details: {
        record: "CNAME",
        resolver: "google",
        rcode: "NOERROR",
        ttl: id === "east" ? 60 : 30,
        answers:
          id === "east"
            ? ["A.EXAMPLE.COM.", "b.example.com"]
            : ["b.example.com", "a.example.com"],
      },
    };
  });
  const data = await parity("propagation", {
    site,
    regions,
    record: "CNAME",
    resolver: "google",
  });
  assert.equal(data.metrics.coverage, "2 of 3");
  assert.equal(data.metrics.comparison, "Same answers");
  assert.equal(data.entries[2].outcome, "Probe unavailable");
});
test("regional TLS keeps untrusted dates and distinguishes target timeouts", async (t) => {
  fake(t, (id) =>
    id === "south"
      ? { ok: false, error: "timeout" }
      : {
          ok: id === "east",
          details: {
            not_before: "2025-01-01T00:00Z",
            not_after:
              id === "east" ? "2027-01-01T00:00Z" : "2026-01-01T00:00Z",
            issuer: "CA",
            san: [site],
          },
        },
  );
  const data = await parity("tls", { site, regions });
  assert.deepEqual(
    data.entries.map((row) => row.outcome),
    ["Verified", "Untrusted", "Target timeout"],
  );
  assert.match(data.entries[1].validUntil, /2026/);
});
test("regional quota is charged per region and outages cannot imply agreement", async (t) => {
  let count = 0;
  fake(t, (id) => {
    if (id !== "east") throw Error();
    return { details: { addresses: ["1.1.1.1"] } };
  });
  for (const ids of [regions, regions.slice(1)]) {
    const result = await call(
      "api/tools/propagation",
      { site, regions: ids },
      {
        ...env,
        CHECK_LIMIT: {
          limit: async () => {
            count++;
            return { success: true };
          },
        },
      },
    );
    assert.equal(
      (await result.json()).metrics.comparison,
      "Insufficient coverage",
    );
  }
  assert.equal(count, 5);
});
test("regional checks refuse redirects without forwarding credentials", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.redirect("https://elsewhere.invalid/", 307),
  );
  const result = await call("api/tools/tls", { site, regions: ["east"] });
  assert.equal((await result.json()).entries[0].outcome, "Probe unavailable");
  assert.equal(request.mock.callCount(), 1);
  assert.equal(request.mock.calls[0].arguments[1].redirect, "manual");
});
