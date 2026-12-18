const KB = 1024;
const DAY = 86400;
const OVERHEAD = 2 * KB;
export const kinds = {
  secret: { max: 64 * KB, ttl: 7 * DAY, views: [1, 1] },
  paste: { max: 512 * KB, ttl: 30 * DAY, views: [0, 100] },
  file: { max: 10 * KB * KB, ttl: 7 * DAY, views: [1, 10] },
};
const CHUNK = 100 * KB;
const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
const json = (data, status = 200) =>
  Response.json(data, { status, headers });
const gone = () => json({ error: "This link has expired or was already used." }, 404);

// One object per item: storage operations inside a single request cannot
// interleave, so a one-time item is handed out exactly once.
export class Share {
  constructor(state) {
    this.storage = state.storage;
  }
  async fetch(request) {
    const s = this.storage;
    const op = new URL(request.url).pathname;
    if (op === "/create") {
      if (await s.get("meta")) return new Response(null, { status: 409 });
      const meta = JSON.parse(request.headers.get("x-meta"));
      const body = new Uint8Array(await request.arrayBuffer());
      const entries = { meta: { ...meta, size: body.length } };
      for (let i = 0; i * CHUNK < body.length; i++)
        entries["c" + i] = body.slice(i * CHUNK, (i + 1) * CHUNK);
      const keys = Object.keys(entries);
      for (let i = 0; i < keys.length; i += 100)
        await s.put(
          Object.fromEntries(keys.slice(i, i + 100).map((k) => [k, entries[k]])),
        );
      await s.setAlarm(meta.expires);
      return new Response(null, { status: 204 });
    }
    const meta = await s.get("meta");
    if (!meta || Date.now() >= meta.expires) {
      await this.alarm();
      return new Response(null, { status: 404 });
    }
    if (op === "/meta")
      return Response.json({
        kind: meta.kind,
        size: meta.size,
        expires: meta.expires,
        views: meta.views,
      });
    const keys = Array.from(
      { length: Math.ceil(meta.size / CHUNK) },
      (_, i) => "c" + i,
    );
    const parts = [];
    for (let i = 0; i < keys.length; i += 100) {
      const got = await s.get(keys.slice(i, i + 100));
      for (const k of keys.slice(i, i + 100)) parts.push(got.get(k));
    }
    if (meta.views === 1) await this.alarm();
    else if (meta.views > 1) await s.put("meta", { ...meta, views: meta.views - 1 });
    return new Response(new Blob(parts), {
      headers: { "x-kind": meta.kind, "x-views": String(Math.max(meta.views - 1, 0)) },
    });
  }
  async alarm() {
    await this.storage.deleteAlarm();
    await this.storage.deleteAll();
  }
}

function params(url) {
  const kind = url.searchParams.get("kind");
  const rule = Object.hasOwn(kinds, kind) ? kinds[kind] : null;
  const num = (name) => {
    const v = url.searchParams.get(name);
    return v !== null && /^\d{1,9}$/.test(v) ? Number(v) : NaN;
  };
  const ttl = num("ttl");
  const views = num("views");
  if (
    !rule ||
    !(ttl >= 60 && ttl <= rule.ttl) ||
    !(views >= rule.views[0] && views <= rule.views[1])
  )
    return null;
  return { kind, rule, ttl, views };
}

export async function share(request, env) {
  const url = new URL(request.url);
  const match = /^\/api\/share(?:\/([A-Za-z0-9_-]{22})\/(meta|open))?$/.exec(
    url.pathname,
  );
  if (!match) return json({ error: "Not found." }, 404);
  const [, id, action] = match;
  const method = id ? (action === "meta" ? "GET" : "POST") : "POST";
  if (request.method !== method)
    return new Response(null, { status: 405, headers: { ...headers, Allow: method } });
  if (
    !(
      await env.SHARE_LIMIT.limit({
        key: request.headers.get("cf-connecting-ip") || "local",
      })
    ).success
  )
    return json({ error: "Too many requests. Try again in a minute." }, 429);

  if (id) {
    const response = await env.SHARE.get(env.SHARE.idFromName(id)).fetch(
      "https://share/" + action,
      { method: "POST" },
    );
    if (!response.ok) return gone();
    return new Response(response.body, {
      headers: {
        ...headers,
        "Content-Type":
          action === "meta" ? "application/json" : "application/octet-stream",
        ...(action === "open" && { "X-Views-Left": response.headers.get("x-views") }),
      },
    });
  }

  const p = params(url);
  if (!p) return json({ error: "Check the type, expiry and view count." }, 400);
  const limit = p.rule.max + OVERHEAD;
  const length = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length < 29)
    return json({ error: "Send the encrypted data with a length." }, 411);
  if (length > limit)
    return json({ error: "That is larger than the limit for this tool." }, 413);
  const body = await request.arrayBuffer();
  if (body.byteLength !== length)
    return json({ error: "The upload was incomplete." }, 400);
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const newId = btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .slice(0, 22);
  const expires = Date.now() + p.ttl * 1000;
  const created = await env.SHARE.get(env.SHARE.idFromName(newId)).fetch(
    "https://share/create",
    {
      method: "POST",
      headers: {
        "x-meta": JSON.stringify({ kind: p.kind, views: p.views, expires }),
      },
      body,
    },
  );
  if (!created.ok) return json({ error: "Could not store this item." }, 503);
  return json({ id: newId, expires }, 201);
}
