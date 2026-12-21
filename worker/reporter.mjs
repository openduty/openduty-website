const origin = "https://openduty.com";
const api = "/api/public/reporter";
const method = "/status/methodology";
const escape = (v) =>
  String(v ?? "—")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const slug = /^[a-z0-9][a-z0-9-]{0,62}$/;
const percent = (n) => (Number.isFinite(n) ? (100 * n).toFixed(3) + "%" : "—");
const time = (v) =>
  Number.isFinite(Date.parse(v))
    ? new Date(v).toISOString().replace("T", " ").slice(0, 19) + " UTC"
    : "No data";
function state(s) {
  const age = Date.now() - Date.parse(s.checked_at);
  return s.check_interval_seconds &&
    age >= -30000 &&
    age <= 2000 * s.check_interval_seconds
    ? s.status
    : "unknown";
}
function badge(status) {
  return `<strong data-state="${escape(status)}">${escape(status || "unknown").replaceAll("_", " ")}</strong>`;
}
function label(s) {
  return ["openai-api", "anthropic-api"].includes(s.service)
    ? s.name + " (status page reachability only)"
    : s.name;
}
function list(services, embed) {
  if (!services.length) return "<p>No published measurements yet.</p>";
  const priority = (s) => ({ operational: 2, unknown: 1 })[state(s)] ?? 0;
  const rows = embed
    ? services.toSorted((a, b) => priority(a) - priority(b)).slice(0, 4)
    : services;
  return rows
    .map(
      (s) =>
        `<a class="row" href="/status/${s.service}" target="_top"><b>${escape(label(s))}</b>${badge(state(s))}<span>${percent(s.uptime_24h)} <small>24h</small></span><small>${time(s.checked_at)}</small></a>`,
    )
    .join("");
}
function detail(s) {
  const official = s.official_status_url;
  return `<p>${badge(state(s))} · ${time(s.checked_at)} · ${s.check_interval_seconds ? "Every " + s.check_interval_seconds + " seconds" : "No active check"}</p>
  <div class="stats"><div>24-hour uptime<b>${percent(s.uptime_24h)}</b></div><div>30-day uptime<b>${percent(s.uptime_30d)}</b></div></div>
  <h2>Regional observations</h2>
  ${s.regions.map((r) => `<div class="row"><b>${escape(r.name)}</b>${badge(state({ ...r, check_interval_seconds: s.check_interval_seconds }))}<span>HTTP ${escape(r.http_status)} · ${escape(r.latency_ms)} ms</span><small>${time(r.checked_at)}</small></div>`).join("") || "<p>No regional samples yet.</p>"}
  <h2>Last 90 days</h2>
  <div class="bars">${s.days_90.map((d) => `<span data-state="${escape(d.status)}" title="${escape(d.date)} · ${escape(d.status)}"><span class="sr">${escape(d.date)} ${escape(d.status)}</span></span>`).join("")}</div>
  <p>${s.days_90.length ? "Oldest first. Blue indicates days without a recorded incident, amber indicates disruption and gray indicates missing data." : "No daily history yet."}</p>
  ${typeof official === "string" && /^https:\/\//.test(official) ? `<a href="${escape(official)}">Official service status ↗</a>` : ""}`;
}

function html(path, title, body, status = 200) {
  const embed = path === "/status/embed";
  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": status === 200 ? "public, max-age=60" : "no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy":
      "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors " +
      (embed ? "'self'" : "'none'"),
  };
  if (embed) headers["X-Robots-Tag"] = "noindex";
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} | OpenDuty</title><link rel="canonical" href="${origin}${embed ? "/status" : path}">
<style>
body{margin:auto;max-width:980px;font:16px/1.5 system-ui;color:#101827;padding:${embed ? "0" : "32px 5%"}}
h2{font-size:20px;margin:12px 0}nav,footer,.stats{display:flex;flex-wrap:wrap;gap:24px;align-items:center}nav a:first-child{font-size:23px;color:#090b10;margin-right:auto}
a{color:#1555ed;text-decoration:none;font-weight:600}a:hover{text-decoration:underline}
h1{font-size:clamp(32px,5vw,52px);line-height:1.1;letter-spacing:-.04em;margin:48px 0 16px}
p,small,footer{color:#495467;font-weight:400}footer{margin-top:32px}
.row{display:grid;grid-template-columns:1.2fr 1fr 1fr 1.3fr;gap:6px;align-items:center;padding:14px 10px;border-bottom:1px solid #dce3ed;color:inherit;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
a.row:hover{background:#f5f8fc;text-decoration:none;color:#1555ed}
[data-state]{--tone:#ac5200;color:var(--tone);text-transform:capitalize}
[data-state=operational],[data-state=up]{--tone:#1555ed}
[data-state=unknown]{--tone:#64748b}
.stats{background:#f5f8fc;padding:22px;border-radius:8px}.stats b{display:block;font-size:26px}
.bars{display:flex;gap:2px}.bars>span{background:var(--tone);height:44px;flex:1}.sr{position:absolute;clip-path:inset(50%);width:1px;overflow:hidden}
@media(max-width:720px){.row{grid-template-columns:1fr 1fr;font-size:14px;padding:8px 4px}.row small{font-size:11px}}
</style><main>${embed ? "<h2>Public outage report</h2>" : `<nav><a href="/">OpenDuty</a><a href="/status">Service status</a><a href="${method}">Methodology</a></nav><h1>${escape(title)}</h1>`}${body}</main></html>`,
    { status, headers },
  );
}

export async function reporter(
  request,
  read = fetch,
  cache = globalThis.caches?.default,
) {
  const path = new URL(request.url).pathname;
  const json = path.startsWith(api);
  if (!["GET", "HEAD"].includes(request.method))
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  if (path === method)
    return html(
      path,
      "How we measure availability",
      `<p>OpenDuty independently checks public homepages or health endpoints from multiple regions at intervals of at least two minutes. These samples cover the selected endpoint. Sign-in, payments and other features can behave differently.</p>
  <h2>Reading the report</h2><p>Core combines regional results using each monitor’s failure quorum. A partial failure can indicate a regional problem. Missing or stale measurements are unknown. We show the last observation time in UTC and mark results older than two intervals as unknown.</p>
  <p>Uptime uses the past 24 hours and 30 days of quorum-aware check history. Daily bars show recorded incidents over 90 days. An incident-free day does not guarantee uninterrupted monitoring. A dash means no measurement is available. Reports can be cached for a minute.</p><a href="${api}.json">Public JSON</a>`,
    );
  const embed = path === "/status/embed";
  const summary = embed || path === "/status" || path === api + ".json";
  const id = summary
    ? ""
    : (json
        ? /^\/api\/public\/reporter\/([^/]+)\.json$/
        : /^\/status\/([^/]+)$/
      ).exec(path)?.[1];
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  };
  const fail = (code) => {
    const message =
      code === 404
        ? "Report not found"
        : "Measurements temporarily unavailable";
    return json
      ? Response.json({ error: message }, { status: code, headers })
      : html(
          path,
          message,
          `<p>${message}. <a target="_top" href="/status">View all services</a></p>`,
          code,
        );
  };
  if (!summary && !slug.test(id ?? "")) return fail(404);
  const route = api + (id ? "/" + id : "") + ".json";
  const key = new Request(origin + route);
  try {
    let response = await cache?.match(key);
    if (!response) {
      const upstream = await read("https://app.openduty.com" + route, {
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
      });
      if (id && upstream.status === 404) return fail(404);
      if (!upstream.ok) return fail(503);
      const data = await upstream.json();
      const items = id ? [data] : data.services;
      if (
        !Array.isArray(items) ||
        items.some(
          (s) =>
            typeof s.service !== "string" ||
            !slug.test(s.service) ||
            (id &&
              (s.service !== id ||
                !Array.isArray(s.regions) ||
                !Array.isArray(s.days_90))) ||
            (s.check_interval_seconds !== null &&
              (!Number.isSafeInteger(s.check_interval_seconds) ||
                s.check_interval_seconds < 120)),
        )
      )
        return fail(503);
      const body = JSON.stringify(data);
      const hash = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(body),
      );
      response = new Response(body, {
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=60",
          ETag: '"' + btoa(String.fromCharCode(...new Uint8Array(hash))) + '"',
        },
      });
      if (cache) await cache.put(key, response.clone()).catch(() => {});
    }
    if (json) {
      if (request.headers.get("if-none-match") === response.headers.get("etag"))
        return new Response(null, { status: 304, headers: response.headers });
      return response;
    }
    const data = await response.json();
    return html(
      path,
      id ? label(data) + " status" : "Public outage report",
      (id
        ? detail(data)
        : (embed
            ? ""
            : "<p>Independent checks of public endpoints. Times are UTC.</p>") +
          list(data.services, embed)) +
        (embed
          ? ""
          : `<footer><a href="${route}">JSON</a><a href="${method}">How we measure availability</a></footer>`),
    );
  } catch {
    return fail(503);
  }
}
