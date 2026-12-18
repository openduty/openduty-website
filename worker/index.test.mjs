import packet from "dns-packet";
import { readAnswer } from "./custom-dns.mjs";
import { EventEmitter } from "node:events";
import { recordNetwork } from "./speed.mjs";
import { certificateDetails } from "./certificate.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import worker, { hostname } from "./index.mjs";

const allow = { limit: async () => ({ success: true }) };
const bindings = { CHECK_LIMIT: allow, SITE_LIMIT: allow };

function run(tool, env = bindings, resolver, nameserver) {
  const body = JSON.stringify({
    site: "example.com",
    tool,
    resolver,
    nameserver,
  });
  return worker.fetch(
    new Request("https://openduty.com/api/tools", {
      method: "POST",
      body,
      headers: {
        "Content-Type": "application/json",
        "Content-Length": String(body.length),
        Origin: "https://openduty.com",
      },
    }),
    env,
  );
}

function fixtures(t, values, respond) {
  return t.mock.method(globalThis, "fetch", async (url, options) => {
    if (
      url.startsWith("https://cloudflare-dns.com/") ||
      url.startsWith("https://dns.google/")
    ) {
      const type = url.endsWith("=A") ? 1 : 28;
      return Response.json({
        Status: 0,
        Answer: values.filter((r) => r.type === type),
      });
    }
    return respond(url, options);
  });
}

const records = [{ type: 1, data: "1.1.1.1", TTL: 60 }];

test("accepts only bare public domain names or homepage URLs", () => {
  assert.equal(hostname(" https://EXAMPLE.com/ "), "example.com");
  for (const value of [
    null,
    "localhost",
    "a.local",
    "127.0.0.1",
    "[::1]",
    "example.com:80",
    "example.com/path",
    "a@b.com",
    "example.com?token=1",
    "file:///example.com",
  ])
    assert.equal(hostname(value), null);
});

test("rejects mixed private and public answers before connecting", async (t) => {
  const mock = fixtures(t, [...records, { type: 28, data: "::1", TTL: 60 }]);
  assert.equal((await run("speed")).status, 422);
  assert.equal(mock.mock.callCount(), 2);
});

test("DNS checks stop after the address lookups", async (t) => {
  const mock = fixtures(t, records);
  assert.deepEqual(
    (await (await run("dns", bindings, "cloudflare")).json()).records,
    [{ type: "A", address: "1.1.1.1", ttl: 60 }],
  );
  assert.equal(mock.mock.callCount(), 2);
});

test("stops at redirects and returns only selected headers", async (t) => {
  fixtures(t, records, (url, options) => {
    assert.equal(url, "https://example.com/");
    assert.equal(options.redirect, "manual");
    return new Response(null, {
      status: 302,
      headers: {
        "set-cookie": "private",
        location: "/login",
        "cache-control": "private",
      },
    });
  });
  const data = await (await run("http")).json();
  assert.equal(data.status, 302);
  assert.deepEqual(data.headers, { "cache-control": "private" });
});

test("waterfall preserves redirects, strips queries and separates download time", () => {
  const events = new EventEmitter();
  const report = recordNetwork(events, () => assert.fail("Unexpected cutoff"));
  const requestId = "page";
  for (const [timestamp, path] of [
    [10, "/"],
    [10.05, "/login?private=1"],
  ]) {
    events.emit("Network.requestWillBeSent", {
      requestId,
      timestamp,
      type: "Document",
      request: { url: "https://example.com" + path },
      redirectResponse:
        timestamp === 10 ? undefined : { status: 302, encodedDataLength: 85 },
    });
  }
  events.emit("Network.responseReceived", {
    requestId,
    timestamp: 10.15,
    response: {
      status: 200,
      timing: { requestTime: 10.05, receiveHeadersEnd: 80 },
    },
  });
  events.emit("Network.loadingFinished", {
    requestId,
    timestamp: 10.2,
    encodedDataLength: 512,
  });
  events.emit("Page.loadEventFired", { timestamp: 10.25 });
  const { rows, loadMs } = report();
  assert.equal(loadMs, 250);
  assert.equal(rows[0].duration, 50);
  assert.equal(rows[0].status, 302);
  assert.equal(rows[1].name, "example.com/login");
  assert.equal(rows[1].duration, 150);
  assert.equal(rows[1].wait, 80);
  assert.equal(rows[1].bytes, 512);
});

test("waterfall stops on oversized transfers", () => {
  const events = new EventEmitter();
  let stopped = false;
  recordNetwork(events, () => {
    stopped = true;
  });
  events.emit("Network.requestWillBeSent", {
    requestId: "1",
    timestamp: 1,
    request: { url: "https://example.com/" },
  });
  events.emit("Network.dataReceived", {
    requestId: "1",
    encodedDataLength: 11 * 1024 * 1024,
  });
  assert.equal(stopped, true);
});

test("enforces both limits before DNS", async (t) => {
  const mock = fixtures(t, records);
  for (const key of Object.keys(bindings))
    assert.equal(
      (
        await run("tls", {
          ...bindings,
          [key]: { limit: async () => ({ success: false }) },
        })
      ).status,
      429,
    );
  assert.equal(mock.mock.callCount(), 0);
});

test("certificate timestamps use UTC and preserve the leaf identity", () => {
  const cert = {
    subjectName: () => "example.com",
    subjectAlternativeNames: () => ["example.com", "*.example.com"],
    issuer: () => "Test CA",
    protocol: () => "TLS 1.3",
    validFrom: () => 1704067200,
    validTo: () => 1704153600,
  };
  assert.deepEqual(certificateDetails(cert, 1704110400000), {
    subject: "example.com",
    issuer: "Test CA",
    names: ["example.com", "*.example.com"],
    protocol: "TLS 1.3",
    validFrom: "2024-01-01T00:00:00.000Z",
    validTo: "2024-01-02T00:00:00.000Z",
    checkedAt: "2024-01-01T12:00:00.000Z",
  });
  assert.throws(() => certificateDetails({ ...cert, validTo: () => NaN }));
});

test("requires a supported DNS resolver before making requests", async (t) => {
  const mock = fixtures(t, records);
  for (const resolver of [undefined, "unknown", "__proto__", ["google"]])
    assert.equal((await run("dns", bindings, resolver)).status, 400);
  assert.equal(mock.mock.callCount(), 0);
});

test("Google handles both address families when selected", async (t) => {
  const mock = fixtures(t, records);
  const data = await (await run("dns", bindings, "google")).json();
  assert.equal(data.resolver, "Google (8.8.8.8)");
  assert.deepEqual(
    mock.mock.calls.map((call) => call.arguments[0]),
    [
      "https://dns.google/resolve?name=example.com&type=A",
      "https://dns.google/resolve?name=example.com&type=AAAA",
    ],
  );
});

test("custom DNS rejects non-public resolvers, URLs and arbitrary ports", async (t) => {
  const mock = fixtures(t, [{ type: 1, data: "192.168.10.5", TTL: 30 }]);
  for (const name of [
    "",
    "127.0.0.1",
    "::1",
    "fc00::1",
    "169.254.169.254",
    "::ffff:127.0.0.1",
    "9.9.9.9:8080",
    "https://example.com/",
  ])
    assert.equal((await run("dns", bindings, "custom", name)).status, 400);
  assert.equal(mock.mock.callCount(), 0);
  assert.equal(
    (await run("dns", bindings, "custom", "dns.example.com")).status,
    422,
  );
  assert.equal(mock.mock.callCount(), 2);
});

test("custom DNS verifies the response ID and question and preserves TTL", () => {
  const data = packet.encode({
    type: "response",
    id: 9,
    questions: [{ name: "example.com", type: "A" }],
    answers: [{ name: "example.com", type: "A", ttl: 123, data: "1.1.1.1" }],
  });
  assert.deepEqual(readAnswer(data, 9, "example.com", "A"), [
    { type: "A", address: "1.1.1.1", ttl: 123 },
  ]);
  assert.throws(() => readAnswer(data, 8, "example.com", "A"));
  assert.throws(() => readAnswer(data, 9, "example.org", "A"));
  assert.throws(() => readAnswer(data, 9, "example.com", "AAAA"));
});

test("http and www requests redirect to the canonical https origin", async () => {
  const go = (url, method = "GET") =>
    worker.fetch(new Request(url, { method }), {});
  for (const [from, status] of [
    ["http://openduty.com/tools?a=1", 301],
    ["https://www.openduty.com/tools?a=1", 301],
    ["http://www.openduty.com/tools?a=1", 301],
  ]) {
    const r = await go(from);
    assert.equal(r.status, status, from);
    assert.equal(r.headers.get("location"), "https://openduty.com/tools?a=1");
  }
  const visitor = await worker.fetch(
    new Request("https://openduty.com/tools", {
      headers: { "cf-visitor": '{"scheme":"http"}' },
    }),
    {},
  );
  assert.equal(visitor.status, 301);
  const post = await go("https://www.openduty.com/api/tools/tls", "POST");
  assert.equal(post.status, 308);
  assert.equal(post.headers.get("location"), "https://openduty.com/api/tools/tls");
  const plain = await worker.fetch(
    new Request("http://openduty.com/api/paste", { method: "POST" }),
    { SHARE_LIMIT: { limit: async () => ({ success: true }) } },
  );
  assert.equal(plain.status, 400);
});

test("/pricing redirects to the homepage pricing section", async () => {
  const r = await worker.fetch(new Request("https://openduty.com/pricing"), {});
  assert.equal(r.status, 301);
  assert.equal(r.headers.get("location"), "https://openduty.com/#pricing");
});
