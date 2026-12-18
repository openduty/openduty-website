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
