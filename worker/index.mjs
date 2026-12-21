import { reporter } from "./reporter.mjs";
import { activity } from "./activity.mjs";
import { status } from "./status.mjs";
import { share } from "./share.mjs";
import { gradeHeaders } from "../app/tools/headers.mjs";
import { count, browserEvent } from "./events.mjs";
import { uptimeBadge } from "../app/tools/badge.mjs";
import { locations, selection, compare } from "./regions.mjs";
import catalog from "../app/tools/catalog.json" with { type: "json" };
import { mcp, openapi, schema } from "./agents.mjs";
import {
  InputError,
  calculate,
  domainReport,
  dnsReport,
  webReport,
} from "./diagnostics.mjs";
import { measurePage } from "./speed.mjs";
import resolvers from "../app/tools/resolvers.json" with { type: "json" };
import { inspectCertificate } from "./certificate.mjs";
import { publicIP, queryDNS } from "./custom-dns.mjs";

function reply(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export { Share } from "./share.mjs";

export function hostname(value) {
  if (typeof value !== "string") return null;
  const name = value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");
  if (
    name.length > 253 ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(name)
  )
    return null;
  if (
    /\.(local|internal|lan|home|invalid|test|localhost|arpa|onion|example)$/.test(
      name,
    )
  )
    return null;
  return name;
}

async function addresses(host, type, signal, resolver) {
  if (resolver.address) return queryDNS(resolver.address, host, type, signal);
  const response = await fetch(
    `${resolver.endpoint}?name=${host}&type=${type}`,
    {
      headers: { Accept: "application/dns-json" },
      signal,
    },
  );
  if (!response.ok) throw new Error("DNS unavailable");
  const answer = await response.json();
  if (![0, 3].includes(answer.Status) || answer.TC)
    throw new Error("DNS lookup failed");
  return (answer.Answer ?? [])
    .filter((record) => record.type === (type === "A" ? 1 : 28))
    .map((record) => ({ type, address: record.data, ttl: record.TTL }));
}

async function lookup(host, signal, resolver) {
  return (
    await Promise.all(
      ["A", "AAAA"].map((type) => addresses(host, type, signal, resolver)),
    )
  ).flat();
}

function publicAddresses(records) {
  return (
    records.length > 0 && records.every(({ address }) => publicIP(address))
  );
}

async function check(host, input, signal, browser, resolver) {
  const { tool } = input;
  if (["records", "propagation", "email"].includes(tool))
    return reply({ host, ...(await dnsReport(host, input, signal)) });
  if (tool === "domain")
    return reply({ host, ...(await domainReport(host, signal)) });
  const records = await lookup(host, signal, resolver);
  if (!records.length)
    return reply(
      {
        error: "No public A or AAAA records found. Check the domain spelling.",
      },
      422,
    );
  if (!publicAddresses(records)) {
    return reply({ error: "Only public websites are supported." }, 422);
  }
  if (tool === "dns") return reply({ host, records, resolver: resolver.label });

  const allowed = async (domain) =>
    Boolean(hostname(domain)) &&
    publicAddresses(await lookup(domain, signal, resolvers.cloudflare));
  if (["redirects", "robots", "sitemap"].includes(tool))
    return reply({ host, ...(await webReport(host, tool, signal, allowed)) });
  if (["screenshot", "vitals", "speed"].includes(tool)) {
    const report = await measurePage(browser, host, signal, allowed, input);
    return reply(
      tool === "speed" ? { host, speed: report } : { host, ...report },
    );
  }
  if (tool === "health") {
    const [page, cert, domain] = await Promise.allSettled([
      measurePage(browser, host, signal, allowed),
      inspectCertificate(browser, host, signal),
      domainReport(host, signal),
    ]);
    const speed = page.value;
    const metrics = {
      dnsAddresses: records.length,
      httpStatus:
        speed?.rows.find((r) => r.type === "Document")?.status ?? "Unavailable",
      pageLoadMs: speed?.loadMs ?? "Unavailable",
      requests: speed?.rows.length ?? "Unavailable",
      certificateExpires: cert.value?.validTo ?? "Unavailable",
      domainExpires: domain.value?.metrics.expires ?? "Unavailable",
    };
    return reply({
      host,
      metrics,
      note: "One sample. Registry dates require a registered domain. Browser checks may be unavailable independently.",
    });
  }
  if (tool === "tls") {
    const certificate = await inspectCertificate(browser, host, signal);
    return reply({ host, certificate });
  }

  // Only the HTTPS homepage. Never forward visitor headers or follow redirects.
  const start = Date.now();
  const response = await fetch(`https://${host}/`, {
    redirect: "manual",
    signal,
    cache: "no-store",
    headers: {
      "User-Agent": "OpenDuty-Website-Check/1.0",
      Accept: "text/html",
    },
  });
  const headersMs = Date.now() - start;
  const result = { host, status: response.status, headersMs };
  if (tool === "headers") {
    await response.body?.cancel();
    if (response.status >= 500)
      return reply({
        host,
        metrics: { grade: "Not graded", httpStatus: response.status, headersMs },
        note: "The server answered with an error, so its headers do not describe the real site. Try again later.",
      });
    const graded = gradeHeaders((name) => response.headers.get(name));
    return reply({
      host,
      ...graded,
      metrics: { ...graded.metrics, httpStatus: response.status, headersMs },
      note:
        "Graded the first HTTPS response" +
        (response.status >= 300 && response.status < 400
          ? " (a redirect; redirects are not followed, so check the final page too)"
          : "") +
        ". Scoring criteria are listed below.",
    });
  }
  if (tool === "http") {
    result.headers = Object.fromEntries(
      [
        "content-type",
        "content-length",
        "cache-control",
        "last-modified",
        "content-encoding",
      ]
        .filter((key) => response.headers.has(key))
        .map((key) => [key, response.headers.get(key).slice(0, 200)]),
    );
  }
  await response.body?.cancel();
  return reply(result);
}

const worker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const plain =
      url.protocol === "http:" ||
      request.headers.get("x-forwarded-proto") === "http" ||
      /"scheme":\s*"http"/.test(request.headers.get("cf-visitor") ?? "");
    if (
      ["openduty.com", "www.openduty.com"].includes(url.hostname) &&
      (url.hostname === "www.openduty.com" || plain)
    ) {
      const safe = ["GET", "HEAD"].includes(request.method);
      if (url.hostname !== "openduty.com" || safe)
        return Response.redirect(
          "https://openduty.com" + url.pathname + url.search,
          safe ? 301 : 308,
        );
    }
    const path = url.pathname;
    if (path === "/pricing" || path === "/pricing/")
      return Response.redirect("https://openduty.com/#pricing", 301);
    if (path === "/status" || path.startsWith("/status/") || path.startsWith("/api/public/reporter")) {
      const response = await reporter(request);
      return request.method === "HEAD" ? new Response(null, response) : response;
    }
    if (path === "/api/activity") return activity(request, env);
    if (path === "/api/status") return status(request, env);
    if (path === "/api/paste" || path === "/api/upload" || path.startsWith("/api/share"))
      return share(request, env);
    if (path.startsWith("/badges/uptime/")) {
      const match =
        /^\/badges\/uptime\/(24h|7d|30d|90d|365d)\/(\d{1,3}(?:\.\d{1,5})?)\.svg$/.exec(
          path,
        );
      if (
        !match ||
        Number(match[2]) > 100 ||
        !["GET", "HEAD"].includes(request.method)
      )
        return new Response(null, { status: 404 });
      const { svg } = uptimeBadge({
        period: match[1],
        availability: Number(match[2]),
      });
      return new Response(request.method === "HEAD" ? null : svg, {
        headers: {
          "Content-Type": "image/svg+xml",
          "Cache-Control": "public, max-age=86400",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'none'",
          "X-Robots-Tag": "noindex",
        },
      });
    }
    if (path === "/api/tools/locations" && request.method === "GET")
      return reply({
        locations: locations(env).map((p) => ({
          id: p.id,
          typedDNS: p.typedDNS === true,
        })),
      });
    if (path === "/tools/openapi.json" && request.method === "GET")
      return reply(openapi(url.origin));
    if (path === "/api/tools" && request.method === "GET")
      return reply({
        tools: catalog.map((t) => ({ ...t, inputSchema: schema(t) })),
      });
    if (
      path !== "/api/events" &&
      path !== "/mcp" &&
      path !== "/api/tools" &&
      !path.startsWith("/api/tools/")
    ) {
      const { default: markdown } = await import("./markdown.mjs");
      return markdown.fetch(request, env);
    }
    const origin = request.headers.get("origin");
    if (origin !== null && origin !== url.origin)
      return reply({ error: "Cross-origin requests are not supported." }, 403);
    if (request.method !== "POST")
      return reply({ error: "POST required." }, 405);
    if (
      request.headers
        .get("content-type")
        ?.split(";")[0]
        .trim()
        .toLowerCase() !== "application/json"
    )
      return reply({ error: "Send application/json." }, 415);
    if (!request.body || Number(request.headers.get("content-length")) > 8192)
      return reply({ error: "Expected a JSON body up to 8 KiB." }, 413);
    let bytes = 0,
      text = "";
    const decoder = new TextDecoder();
    for await (const chunk of request.body) {
      bytes += chunk.byteLength;
      if (bytes > 8192) return reply({ error: "Body too large." }, 413);
      text += decoder.decode(chunk, { stream: true });
    }
    let body;
    try {
      body = JSON.parse(text + decoder.decode());
    } catch {
      return reply({ error: "Invalid JSON." }, 400);
    }
    if (path === "/api/events") return browserEvent(request, env, body);
    const run = async (input) => {
      const channel =
        path === "/mcp"
          ? "mcp"
          : path === "/api/tools" &&
              request.headers.get("origin") === url.origin
            ? "browser"
            : "api";
      const measure = !(
        channel === "browser" && request.headers.get("x-od-private") === "1"
      );
      if (measure) count(env, channel, input?.tool, "start");
      const response = await execute(input, env, request);
      if (measure && response.ok) count(env, channel, input?.tool, "success");
      return response;
    };
    if (path === "/mcp") return mcp(body, run);
    return run(
      path === "/api/tools"
        ? body
        : { ...body, tool: path.slice("/api/tools/".length) },
    );
  },
};

async function execute(input, env, request) {
  const definition = catalog.find((t) => t.id === input?.tool);
  if (!definition) return reply({ error: "Unknown tool." }, 400);
  const planning = definition.group === "Planning";
  const host = planning ? null : hostname(input.site);
  if (!planning && !host)
    return reply(
      {
        error:
          "Enter a public domain such as example.com, without a path, port or query.",
      },
      400,
    );
  const { properties, required } = schema(definition);
  if (
    Object.keys(input).some(
      (k) => k !== "tool" && !Object.hasOwn(properties, k),
    ) ||
    required.some((k) => input[k] === undefined) ||
    Object.entries(properties).some(
      ([k, p]) =>
        input[k] !== undefined &&
        ((p.type === "array"
          ? !Array.isArray(input[k])
          : typeof input[k] !== p.type) ||
          (p.enum && !p.enum.includes(input[k]))),
    )
  )
    return reply(
      { error: "Check the inputs for " + definition.title + "." },
      400,
    );
  const probes = selection(input, env);
  if (!probes)
    return reply(
      {
        error:
          "Choose configured regions. Typed DNS requires both a record and resolver at supported locations.",
      },
      400,
    );
  const provider = input.tool === "dns" ? input.resolver : "cloudflare";
  const custom = provider === "custom";
  if (
    !custom &&
    (typeof provider !== "string" || !Object.hasOwn(resolvers, provider))
  )
    return reply({ error: "Choose a nameserver for this DNS lookup." }, 400);
  for (let i = 0; i < Math.max(1, probes.length); i++)
    if (
      !(
        await env.CHECK_LIMIT.limit({
          key: request.headers.get("cf-connecting-ip") || "local",
        })
      ).success ||
      (host && !(await env.SITE_LIMIT.limit({ key: host })).success)
    )
      return reply(
        { error: "Too many tests. Please try again in a minute." },
        429,
      );
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    if (probes.length)
      return reply(await compare(probes, host, input, controller.signal));
    if (planning) return reply(calculate(input));
    let resolver = resolvers[provider];
    if (custom) {
      const name =
        typeof input.nameserver === "string"
          ? input.nameserver.trim().toLowerCase()
          : "";
      let address = name;
      if (!publicIP(name)) {
        if (!name || hostname(name) !== name)
          return reply(
            {
              error:
                "Enter a public nameserver IP or hostname without a port or URL.",
            },
            400,
          );
        const answers = await lookup(
          name,
          controller.signal,
          resolvers.cloudflare,
        );
        if (!publicAddresses(answers))
          return reply(
            { error: "The nameserver must resolve to public addresses." },
            422,
          );
        address = answers[0].address;
      }
      // Workers cannot open TCP sockets to Cloudflare's own IP range.
      resolver =
        address === "1.1.1.1"
          ? resolvers.cloudflare
          : {
              address,
              label: name === address ? address : `${name} (${address})`,
            };
    }
    return await check(host, input, controller.signal, env.BROWSER, resolver);
  } catch (error) {
    if (error instanceof InputError)
      return reply({ error: error.message }, 422);
    if (custom)
      return reply(
        {
          error:
            "The custom nameserver did not return a usable DNS response. Check that it accepts public DNS queries over TCP port 53.",
        },
        502,
      );
    if (input.tool === "tls" && !controller.signal.aborted) {
      const rejected = error.message?.includes("net::ERR_CERT_");
      return reply(
        {
          error: rejected
            ? "The browser rejected this certificate. It may be expired, untrusted or issued for a different domain. Dates are unavailable."
            : "Could not read the SSL certificate. Check the domain or try again shortly.",
        },
        rejected ? 422 : 502,
      );
    }
    return reply(
      {
        error: controller.signal.aborted
          ? "The check timed out after 10 seconds. Try again shortly."
          : "Could not complete the lookup or HTTPS connection. Check the domain and try again.",
      },
      502,
    );
  } finally {
    clearTimeout(timer);
  }
}

export default worker;
