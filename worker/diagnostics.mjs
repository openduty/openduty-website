import { uptimeBadge } from "../app/tools/badge.mjs";
import { preview, simulate } from "../app/tools/cron.ts";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import resolvers from "../app/tools/resolvers.json" with { type: "json" };
import options from "../app/tools/options.json" with { type: "json" };

import { InputError, postmortem, slo, snapshot } from "../app/tools/planning.mjs";
export { InputError };

export function calculate(input) {
  if (input.tool === "badge") return uptimeBadge(input);
  if (input.tool === "postmortem") return postmortem(input);
  if (input.tool === "statuspage") return snapshot(input);
  if (input.tool === "cron") {
    try {
      if (input.simulation !== undefined && !input.reference)
        throw new InputError(
          "Supply a synthetic UTC reference for the simulation.",
        );
      const result = preview(
        input.expression,
        input.timezone ?? "UTC",
        input.reference ?? new Date().toISOString(),
      );
      if (input.simulation !== undefined)
        return {
          ...result,
          simulation: simulate(input.reference, input.simulation),
        };
      if (input.timezone !== undefined || input.reference !== undefined)
        return result;
      // Preserve the original expression-only response.
      return {
        metrics: { expression: input.expression.trim(), timezone: "UTC" },
        entries: result.entries.map(({ run, utc }) => ({ run, utc })),
      };
    } catch (error) {
      throw new InputError(error.message);
    }
  }
  for (const field of options[input.tool]) {
    const value = input[field.key];
    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > (field.max ?? 1e9)
    )
      throw new InputError("Check the value for " + field.label + ".");
  }
  if (input.tool === "slo") return slo(input);
  if (input.tool === "sla") {
    const seconds = (86400 * (100 - input.target)) / 100;
    return {
      metrics: { availability: input.target + "%" },
      entries: [1, 7, 30, 365].map((days) => ({
        days,
        allowedDowntimeSeconds: +(seconds * days).toFixed(3),
        minutes: +((seconds * days) / 60).toFixed(3),
      })),
    };
  }
  const revenue = (input.minutes * input.revenue) / 60;
  const labor = (input.minutes * input.labor) / 60;
  return {
    metrics: {
      lostRevenue: +revenue.toFixed(2),
      responderCost: +labor.toFixed(2),
      totalCost: +(revenue + labor).toFixed(2),
    },
    note: "All amounts use the same currency as your hourly inputs.",
  };
}

const types = { A: 1, AAAA: 28, CNAME: 5, NS: 2, TXT: 16, MX: 15, CAA: 257 };
async function records(host, type, signal, provider = "cloudflare") {
  if (typeof type !== "string" || !Object.hasOwn(types, type))
    throw new InputError("Select a supported record type.");
  const r = await fetch(
    `${resolvers[provider].endpoint}?name=${host}&type=${type}`,
    { headers: { accept: "application/dns-json" }, signal },
  );
  if (!r.ok) throw new Error("DNS unavailable");
  const data = await r.json();
  if (![0, 3].includes(data.Status) || data.TC)
    throw new Error("Incomplete DNS response");
  return (data.Answer ?? [])
    .filter((row) => row.type === types[type])
    .map((row) => ({ type, value: row.data, ttlSeconds: row.TTL }));
}
export async function dnsReport(host, input, signal) {
  if (input.tool === "records") {
    const entries = await records(host, input.record, signal);
    return {
      metrics: {
        record: input.record,
        answers: entries.length,
        resolver: "Cloudflare",
      },
      entries,
    };
  }
  if (input.tool === "propagation") {
    const sets = await Promise.all(
      Object.keys(resolvers).map(async (provider) => {
        const rows = await Promise.all(
          ["A", "AAAA"].map((type) => records(host, type, signal, provider)),
        );
        return rows
          .flat()
          .map((row) => ({ resolver: resolvers[provider].label, ...row }));
      }),
    );
    const key = (rows) =>
      rows
        .map((r) => r.value)
        .sort()
        .join(",");
    return {
      metrics: {
        comparison: !sets.flat().length
          ? "No addresses"
          : key(sets[0]) === key(sets[1])
            ? "Same addresses"
            : "Different addresses",
      },
      entries: sets.flat(),
      note: "Two recursive resolvers sampled once. Answers can vary with geography, load balancing and cache age.",
    };
  }
  const selector = input.selector ?? "";
  if (
    typeof selector !== "string" ||
    (selector && !/^[a-z0-9_-]{1,63}$/i.test(selector))
  )
    throw new InputError("Enter a single DKIM selector, without the domain.");
  const [txt, mx, dmarc, dkim] = await Promise.all([
    records(host, "TXT", signal),
    records(host, "MX", signal),
    records("_dmarc." + host, "TXT", signal),
    selector ? records(selector + "._domainkey." + host, "TXT", signal) : [],
  ]);
  const groups = {
    SPF: txt.filter((x) => /^"?v=spf1\b/i.test(x.value)),
    DMARC: dmarc.filter((x) => /^"?v=DMARC1\b/i.test(x.value)),
    MX: mx,
    DKIM: dkim.filter((x) => /\bp\s*=\s*[a-z0-9+/]/i.test(x.value)),
  };
  return {
    metrics: Object.fromEntries(
      Object.entries(groups).map(([name, list]) => [
        name,
        name === "DKIM" && !selector
          ? "No selector supplied"
          : list.length
            ? list.length + " found"
            : "Not found",
      ]),
    ),
    entries: Object.entries(groups).flatMap(([name, list]) =>
      list.map((r) => ({ name, value: r.value })),
    ),
    note: "Checks record presence only. It does not verify message signatures or delivery.",
  };
}

export async function domainReport(host, signal) {
  const suffix = host.split(".").at(-1);
  const registry = await fetch("https://data.iana.org/rdap/dns.json", {
    signal,
    cf: { cacheTtl: 86400 },
  });
  const { services } = await registry.json();
  const base = services
    .find(([suffixes]) => suffixes.includes(suffix))?.[1]
    .find((url) => url.startsWith("https://"));
  if (!base)
    throw new InputError(
      "This registry does not publish an HTTPS RDAP service.",
    );
  const r = await fetch(new URL("domain/" + host, base), {
    signal,
    redirect: "manual",
    headers: { accept: "application/rdap+json" },
  });
  if (!r.ok)
    throw new InputError(
      "No registry result. Use the registered domain, without a subdomain.",
    );
  const data = await r.json();
  const date = (name) =>
    data.events?.find((e) => e.eventAction === name)?.eventDate;
  const registrar = data.entities
    ?.find((e) => e.roles?.includes("registrar"))
    ?.vcardArray?.[1]?.find((f) => f[0] === "fn")?.[3];
  return {
    metrics: {
      registered: date("registration") ?? "Not published",
      expires: date("expiration") ?? "Not published",
      registrar: registrar ?? "Not published",
    },
  };
}

async function smallText(response) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let length = 0,
    text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      length += value.byteLength;
      if (length > 524288)
        throw new InputError("The file exceeds the 512 KiB checker limit.");
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
}

export function inspectFile(tool, text) {
  if (tool === "robots") {
    const entries = [];
    let group = false,
      issues = 0;
    for (const [i, raw] of text.split(/\r?\n/).entries()) {
      const line = raw.split("#")[0].trim();
      if (!line) continue;
      const at = line.indexOf(":");
      const directive = at < 0 ? "" : line.slice(0, at).trim().toLowerCase();
      const value = line.slice(at + 1).trim();
      if (directive === "user-agent") group = !!value;
      const issue = !directive
        ? "Missing directive"
        : directive === "user-agent" && !value
          ? "Missing agent"
          : ["allow", "disallow"].includes(directive) && !group
            ? "Missing user-agent"
            : directive === "sitemap" && !/^https?:\/\//i.test(value)
              ? "Expected absolute URL"
              : "";
      if (issue) issues++;
      if (entries.length < 100)
        entries.push({
          line: i + 1,
          directive,
          value: value.slice(0, 300),
          issue,
        });
    }
    return {
      metrics: { issues },
      entries,
      note: "First 100 directives. Checks syntax and grouping, not crawler-specific access.",
    };
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(text) || XMLValidator.validate(text) !== true)
    throw new InputError("Expected well-formed sitemap XML without a DTD.");
  const data = new XMLParser({
    processEntities: false,
    parseTagValue: false,
    removeNSPrefix: true,
    maxNestedTags: 40,
  }).parse(text);
  const list = data.urlset?.url ?? data.sitemapindex?.sitemap;
  if (!list)
    throw new InputError(
      "Expected a urlset or sitemapindex containing entries.",
    );
  const rows = Array.isArray(list) ? list : [list];
  const valid = (row) =>
    typeof row?.loc === "string" &&
    /^https?:\/\//i.test(row.loc) &&
    URL.canParse(row.loc);
  const invalid = rows.filter((row) => !valid(row)).length;
  return {
    metrics: {
      type: data.urlset ? "URL set" : "Sitemap index",
      entries: rows.length,
      invalid,
    },
    entries: rows.slice(0, 50).map((row) => ({
      location: valid(row)
        ? row.loc.split(/[?#]/)[0].slice(0, 300)
        : "Missing or invalid URL",
    })),
    note: "Showing up to 50 entries. URLs are not fetched.",
  };
}
export async function webReport(host, tool, signal, allowed) {
  let url = new URL(
    "https://" +
      host +
      (tool === "robots"
        ? "/robots.txt"
        : tool === "sitemap"
          ? "/sitemap.xml"
          : "/"),
  );
  const entries = [],
    seen = new Set();
  for (let i = 0; i <= 5; i++) {
    if (seen.has(url.href))
      return { metrics: { result: "Redirect loop" }, entries };
    seen.add(url.href);
    const start = Date.now();
    const r = await fetch(url.href, {
      redirect: "manual",
      signal,
      cache: "no-store",
    });
    entries.push({
      url: url.origin + url.pathname,
      status: r.status,
      headersMs: Date.now() - start,
    });
    if (
      ![301, 302, 303, 307, 308].includes(r.status) ||
      !r.headers.has("location")
    ) {
      if (tool !== "redirects" && r.ok)
        return inspectFile(tool, await smallText(r));
      await r.body?.cancel();
      if (tool !== "redirects")
        throw new InputError(
          "The site returned HTTP " + r.status + " for this file.",
        );
      return { metrics: { redirects: i, finalStatus: r.status }, entries };
    }
    await r.body?.cancel();
    const next = new URL(r.headers.get("location"), url);
    if (
      next.protocol !== "https:" ||
      next.port ||
      next.username ||
      next.password ||
      !(await allowed(next.hostname))
    )
      return {
        metrics: {
          result: "Stopped at a non-public or unsupported destination",
        },
        entries,
      };
    next.hash = "";
    url = next;
  }
  return { metrics: { result: "Redirect limit reached" }, entries };
}
