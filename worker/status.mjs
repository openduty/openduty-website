import { locations } from "./regions.mjs";

const site = "openduty.com";

async function run(probe, tool, read) {
  const response = await read(probe.origin + "/v1/check", {
    method: "POST",
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + probe.token,
    },
    body: JSON.stringify({ site, tool }),
  });
  if (!response.ok) throw Error();
  const result = await response.json();
  const age = Date.now() - Date.parse(result.started_at);
  if (
    result.location !== probe.id ||
    result.tool !== tool ||
    result.site !== site ||
    typeof result.ok !== "boolean" ||
    !(age > -30000 && age < 120000)
  )
    throw Error();
  return result;
}

const whole = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : null);

async function measure(probe, read) {
  const [http, tls] = await Promise.allSettled([
    run(probe, "http", read),
    run(probe, "tls", read),
  ]);
  if (http.status !== "fulfilled") return { id: probe.id, ok: false };
  const { ok, details = {}, started_at } = http.value;
  return {
    id: probe.id,
    ok: ok && details.status >= 200 && details.status < 400,
    status: whole(details.status),
    ttfbMs: whole(details.ttfb_ms),
    certDays:
      tls.status === "fulfilled" ? whole(tls.value.details?.days_left) : null,
    measuredAt: new Date(started_at).toISOString(),
  };
}

export async function status(
  request,
  env,
  cache = globalThis.caches?.default,
  read = fetch,
) {
  if (request.method !== "GET")
    return new Response(null, { status: 405, headers: { Allow: "GET" } });
  if (new URL(request.url).search) return new Response(null, { status: 400 });

  const key = new Request("https://openduty.com/api/status");
  const probes = locations(env);
  if (!probes.length) return unavailable();
  try {
    const cached = await cache?.match(key);
    if (cached) return cached;
    const results = await Promise.all(probes.map((p) => measure(p, read)));
    if (!results.some((r) => r.measuredAt)) throw Error();
    const response = Response.json(
      { site, locations: results },
      {
        headers: {
          "Cache-Control": "public, max-age=60",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
    if (cache) await cache.put(key, response.clone()).catch(() => {});
    return response;
  } catch {
    return unavailable();
  }
}

function unavailable() {
  return Response.json(
    { error: "Status unavailable" },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
