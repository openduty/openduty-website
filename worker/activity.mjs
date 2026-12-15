// Fixed upstream and an explicit allowlist keep this public response independent
// of account data, caller headers and future fields added by the stats service.
export async function activity(
  request,
  env,
  cache = globalThis.caches?.default,
  read = fetch,
) {
  if (request.method !== "GET")
    return new Response(null, { status: 405, headers: { Allow: "GET" } });
  if (new URL(request.url).search) return new Response(null, { status: 400 });

  const key = new Request("https://openduty.com/api/activity");
  try {
    if (!env.ACTIVITY_TOKEN) throw Error();
    const cached = await cache?.match(key);
    if (cached) return cached;
    const upstream = await read("https://app.openduty.com/_stats/activity", {
      headers: { Authorization: "Bearer " + env.ACTIVITY_TOKEN },
      redirect: "manual",
      signal: AbortSignal.timeout(6000),
    });
    if (!upstream.ok) throw Error();
    const { checks24h, enabledMonitors, measuredAt } = await upstream.json();
    const age = Date.now() - Date.parse(measuredAt);
    if (
      ![checks24h, enabledMonitors].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) ||
      typeof measuredAt !== "string" ||
      !Number.isFinite(age) ||
      age < -30000 ||
      age > 120000
    )
      throw Error();
    const response = Response.json(
      {
        checks24h,
        enabledMonitors,
        measuredAt: new Date(measuredAt).toISOString(),
      },
      {
        headers: {
          "Cache-Control": "public, max-age=15",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
    if (cache) await cache.put(key, response.clone()).catch(() => {});
    return response;
  } catch {
    return Response.json(
      { error: "Activity unavailable" },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
