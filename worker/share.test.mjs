import test from "node:test";
import assert from "node:assert/strict";
import { Share, share } from "./share.mjs";

function setup(allow = () => true) {
  const objects = new Map();
  const storage = () => {
    const m = new Map();
    return {
      m,
      alarm: null,
      get: async (k) =>
        Array.isArray(k) ? new Map(k.map((x) => [x, m.get(x)])) : m.get(k),
      put: async (k, v) =>
        typeof k === "string" ? m.set(k, v) : Object.entries(k).forEach(([a, b]) => m.set(a, b)),
      setAlarm: async function (t) { this.alarm = t; },
      deleteAlarm: async function () { this.alarm = null; },
      deleteAll: async () => m.clear(),
    };
  };
  const env = {
    SHARE_LIMIT: { limit: async () => ({ success: allow() }) },
    SHARE: {
      idFromName: (n) => n,
      get: (id) => {
        if (!objects.has(id)) objects.set(id, new Share({ storage: storage() }));
        const o = objects.get(id);
        return { fetch: (u, init) => o.fetch(new Request(u, init)) };
      },
    },
  };
  return { env, objects };
}
const post = (path, body, env) =>
  share(
    new Request("https://openduty.com" + path, {
      method: "POST",
      body,
      headers: body ? { "content-length": String(body.length) } : {},
    }),
    env,
  );
const bytes = (n) => {
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i += 65536)
    crypto.getRandomValues(out.subarray(i, Math.min(i + 65536, n)));
  return out;
};

test("a one-time secret opens once and is then deleted", async () => {
  const { env, objects } = setup();
  const data = bytes(200);
  const made = await post("/api/share?kind=secret&ttl=3600&views=1", data, env);
  assert.equal(made.status, 201);
  const { id } = await made.json();
  assert.match(id, /^[A-Za-z0-9_-]{22}$/);
  const meta = await share(new Request(`https://openduty.com/api/share/${id}/meta`), env);
  assert.equal((await meta.json()).kind, "secret");
  const first = await post(`/api/share/${id}/open`, null, env);
  assert.deepEqual(new Uint8Array(await first.arrayBuffer()), data);
  assert.equal((await post(`/api/share/${id}/open`, null, env)).status, 404);
  assert.equal(objects.get(id).storage.m.size, 0);
});

test("a multi-view paste counts views and spans chunks", async () => {
  const { env } = setup();
  const data = bytes(250 * 1024);
  const { id } = await (await post("/api/share?kind=paste&ttl=60&views=2", data, env)).json();
  for (let i = 0; i < 2; i++) {
    const r = await post(`/api/share/${id}/open`, null, env);
    assert.deepEqual(new Uint8Array(await r.arrayBuffer()), data);
  }
  assert.equal((await post(`/api/share/${id}/open`, null, env)).status, 404);
});

test("limits and validation", async () => {
  const { env } = setup();
  const q = (kind, extra = "") => `/api/share?kind=${kind}&ttl=3600&views=1${extra}`;
  assert.equal((await post(q("file"), bytes(10 * 1024 * 1024 + 2049), env)).status, 413);
  assert.equal((await post(q("file"), bytes(10 * 1024 * 1024), env)).status, 201);
  assert.equal((await post(q("secret"), bytes(64 * 1024 + 2049), env)).status, 413);
  assert.equal((await post("/api/share?kind=nope&ttl=3600&views=1", bytes(40), env)).status, 400);
  assert.equal((await post("/api/share?kind=secret&ttl=10&views=1", bytes(40), env)).status, 400);
  assert.equal((await post("/api/share?kind=secret&ttl=3600&views=2", bytes(40), env)).status, 400);
  assert.equal((await post("/api/share?kind=file&ttl=999999999&views=1", bytes(40), env)).status, 400);
  assert.equal((await post(q("secret"), bytes(5), env)).status, 411);
  assert.equal((await share(new Request("https://openduty.com/api/share/short/open", { method: "POST" }), env)).status, 404);
});

test("rate limit and expiry", async () => {
  let ok = true;
  const { env } = setup(() => ok);
  const { id } = await (await post("/api/share?kind=secret&ttl=60&views=1", bytes(40), env)).json();
  ok = false;
  assert.equal((await post(`/api/share/${id}/open`, null, env)).status, 429);
  ok = true;
  const realNow = Date.now;
  Date.now = () => realNow() + 61000;
  try {
    assert.equal((await post(`/api/share/${id}/open`, null, env)).status, 404);
  } finally {
    Date.now = realNow;
  }
});

test("curl uploads produce one-view links compatible with the browser vault", async () => {
  const { env, objects } = setup();
  for (const [path, page, kind, name, data] of [
    ["/api/paste", "pastebin", "paste", "", new TextEncoder().encode("line 1\nline 2 ✓\n")],
    ["/api/upload?name=app.log.gz", "send-file", "file", "app.log.gz", bytes(200000)],
  ]) {
    const response = await post(path, data, env);
    assert.equal(response.status, 201);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const link = new URL(await response.text());
    assert.equal(link.pathname, "/tools/" + page);
    assert.match(link.hash, /^#[\w-]{22}\.[\w-]{43}$/);
    const [id, key] = link.hash.slice(1).split(".");
    const meta = objects.get(id).storage.m.get("meta");
    assert.equal(meta.views, 1);
    assert.ok(Math.abs(meta.expires - Date.now() - 86400000) < 5000);
    const open = () => post(`/api/share/${id}/open`, null, env);
    const encrypted = new Uint8Array(await (await open()).arrayBuffer());
    const aes = await crypto.subtle.importKey("raw", Buffer.from(key, "base64url"), "AES-GCM", false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: encrypted.slice(0, 12) }, aes, encrypted.slice(12));
    const end = 4 + new DataView(plain).getUint32(0);
    assert.deepEqual(JSON.parse(new TextDecoder().decode(plain.slice(4, end))), { kind, name, type: "" });
    assert.deepEqual(new Uint8Array(plain, end), data);
    assert.equal((await open()).status, 404);
  }
});

test("curl uploads enforce limits before storage", async () => {
  const { env, objects } = setup();
  assert.equal((await post("/api/paste", Uint8Array.of(255), env)).status, 400);
  assert.equal((await post("/api/paste", bytes(512 * 1024 + 1), env)).status, 413);
  assert.equal((await post("/api/upload?views=0", bytes(10), env)).status, 400);
  assert.equal((await post("/api/paste?ttl=59", bytes(10), env)).status, 400);
  assert.equal((await post("/api/paste", bytes(10), setup(() => false).env)).status, 429);
  assert.equal(objects.size, 0);
});
