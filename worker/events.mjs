import catalog from "../app/tools/catalog.json" with { type: "json" };
const ids = new Set(catalog.map((t) => t.id));
export function count(env, channel, tool, event) {
  if (!ids.has(tool) && !(tool === "site" && event === "app")) return;
  try {
    if (!env.TOOL_USAGE) return false;
    env.TOOL_USAGE.writeDataPoint({
      indexes: [tool],
      blobs: [channel, tool, event],
      doubles: [1],
    });
    return true;
  } catch {
    // Metrics must never interrupt a diagnostic.
    return false;
  }
}
export async function browserEvent(request, env, body) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return new Response(null, { status: 403 });
  if (
    !body ||
    Object.keys(body).length !== 2 ||
    !["start", "success", "export", "app"].includes(body.event) ||
    !(ids.has(body.tool) || (body.tool === "site" && body.event === "app"))
  )
    return new Response(null, { status: 400 });
  if (
    env.EVENT_LIMIT &&
    !(
      await env.EVENT_LIMIT.limit({
        key: request.headers.get("cf-connecting-ip") || "local",
      })
    ).success
  )
    return new Response(null, { status: 429 });
  const accepted = count(env, "browser", body.tool, body.event);
  return new Response(null, { status: accepted ? 204 : 503 });
}
