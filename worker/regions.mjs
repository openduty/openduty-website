// Configuration lives in one Worker secret. Clients only see stable IDs.
export function locations(env) {
  try {
    const list = JSON.parse(env.REGIONAL_PROBES || "[]");
    if (
      !Array.isArray(list) ||
      list.length > 3 ||
      new Set(list.map((p) => p.id)).size !== list.length
    )
      return [];
    return list.filter(
      (p) =>
        typeof p.id === "string" &&
        /^[a-z0-9][a-z0-9-]{0,62}$/.test(p.id) &&
        typeof p.token === "string" &&
        /^\S{32,}$/.test(p.token) &&
        new URL(p.origin).protocol === "https:" &&
        new URL(p.origin).origin === p.origin,
    );
  } catch {
    return [];
  }
}

export function selection(input, env) {
  if (input.regions === undefined)
    return input.tool === "propagation" && (input.record || input.resolver)
      ? null
      : [];
  const ids = input.regions;
  if (
    !Array.isArray(ids) ||
    ids.length < 1 ||
    ids.length > 3 ||
    new Set(ids).size !== ids.length
  )
    return null;
  const probes = locations(env).filter((p) => ids.includes(p.id));
  if (probes.length !== ids.length) return null;
  if (
    input.tool === "propagation" &&
    (input.resolver || input.record) &&
    (!input.record ||
      !input.resolver ||
      probes.some((p) => p.typedDNS !== true))
  )
    return null;
  return probes;
}

async function read(response) {
  if (!response.ok || !response.body) throw Error();
  let size = 0,
    text = "";
  const decoder = new TextDecoder();
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > 65536) throw Error();
    text += decoder.decode(chunk, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}
const field = (v) =>
  typeof v === "string" || Number.isFinite(v) ? String(v).slice(0, 512) : "—";
const join = (v) => (Array.isArray(v) ? v.map(field).join(", ") : "—");
function certificate(d) {
  return {
    subject: field(d.subject),
    issuer: field(d.issuer),
    validFrom: field(d.not_before),
    validUntil: field(d.not_after),
    daysLeft: field(d.days_left),
    names: join(d.san),
    protocol: field(d.tls_version),
    endpoint: field(d.ip),
    handshakeMs: field(d.handshake_ms),
    fingerprint: field(d.sha256),
  };
}

async function measure(probe, site, input, signal) {
  const dns = input.tool === "propagation";
  const tool = dns ? "dns" : "tls";
  const { record, resolver } = input;
  const row = {
    region: probe.id,
    outcome: "Probe unavailable",
    observed: "—",
    totalMs: "—",
    ...(dns
      ? {
          resolver: resolver || "System",
          record: record || "A + AAAA",
          answers: "—",
          ttlSeconds: "—",
        }
      : certificate({})),
  };
  try {
    const result = await read(
      await fetch(probe.origin + "/v1/check", {
        method: "POST",
        redirect: "manual",
        signal,
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + probe.token,
        },
        body: JSON.stringify({ site, tool, record, resolver }),
      }),
    );
    if (
      result.location !== probe.id ||
      result.tool !== tool ||
      result.site !== site ||
      typeof result.ok !== "boolean" ||
      !Number.isFinite(Date.parse(result.started_at))
    )
      throw Error();
    const d = result.details ?? {};
    const observation = {
      ...row,
      observed: field(result.started_at),
      totalMs: field(result.total_ms),
      outcome: result.error === "timeout" ? "Target timeout" : "Check failed",
    };
    if (!dns) {
      if (!d.not_after || !d.not_before) return { row: observation };
      const valid =
        result.ok &&
        d.verified !== false &&
        Date.parse(d.not_before) <= Date.parse(result.started_at) &&
        Date.parse(result.started_at) < Date.parse(d.not_after);
      return {
        row: {
          ...observation,
          ...certificate(d),
          outcome: valid ? "Verified" : "Untrusted",
        },
        key: valid ? "Verified" : "Untrusted",
      };
    }
    if (record && (d.resolver !== resolver || d.record !== record))
      return { row: observation };
    const code = record ? d.rcode : "NOERROR";
    if (["NXDOMAIN", "SERVFAIL"].includes(code))
      return {
        row: { ...observation, outcome: code },
        key: code === "NXDOMAIN" ? code : undefined,
      };
    if (!result.ok || code !== "NOERROR") return { row: observation };
    const values = record ? d.answers : d.addresses;
    if (!Array.isArray(values) || values.some((v) => typeof v !== "string"))
      throw Error();
    const normalized = [
      ...new Set(
        values.map((v) =>
          record === "CNAME" ? v.toLowerCase().replace(/\.$/, "") : v,
        ),
      ),
    ].sort();
    return {
      row: {
        ...observation,
        outcome: values.length ? "Answered" : "No data",
        answers: join(normalized) || "—",
        ttlSeconds: field(d.ttl),
      },
      key: JSON.stringify(normalized),
    };
  } catch {
    return { row };
  }
}

export async function compare(probes, site, input, signal) {
  const results = await Promise.all(
    probes.map((p) => measure(p, site, input, signal)),
  );
  const keys = results.flatMap((r) => (r.key === undefined ? [] : [r.key]));
  const dns = input.tool === "propagation";
  const comparison =
    keys.length < 2
      ? "Insufficient coverage"
      : new Set(keys).size === 1
        ? dns
          ? "Same answers"
          : "Same trust result"
        : dns
          ? "Different answers"
          : "Different trust results";
  return {
    host: site,
    metrics: {
      site,
      coverage: keys.length + " of " + results.length,
      comparison,
    },
    entries: results.map((r) => r.row),
    note: dns
      ? "Coverage counts comparable responses. Recursive caches and geographic routing can produce different answers."
      : "Trust is evaluated separately at each location. Valid CDN certificates can differ. A dash means the probe did not report this field.",
  };
}
