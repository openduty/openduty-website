// Both creation and reading use a closed list. Never serialize a raw response.
const numeric = [
  "status",
  "headersMs",
  "requests",
  "pageLoadMs",
  "dnsAddresses",
  "httpStatus",
  "answers",
  "entries",
  "invalid",
  "issues",
  "redirects",
  "finalStatus",
  "firstContentfulPaintMs",
  "largestContentfulPaintMs",
  "layoutShift",
];
const dates = [
  "checked",
  "validFrom",
  "validTo",
  "certificateExpires",
  "domainExpires",
  "expires",
  "created",
];
const outcomes = [
  "Same addresses",
  "Different addresses",
  "No addresses",
  "Same answers",
  "Different answers",
  "Same trust result",
  "Different trust results",
  "Insufficient coverage",
  "Redirect loop",
  "Redirect limit reached",
];
function clean(source) {
  /** @type {Record<string, string | number>} */
  const data = {};
  for (const key of numeric)
    if (Number.isFinite(source[key])) data[key] = source[key];
  for (const key of dates)
    if (
      typeof source[key] === "string" &&
      /^\d{4}-\d\d-\d\dT/.test(source[key]) &&
      Number.isFinite(Date.parse(source[key]))
    )
      data[key] = new Date(source[key]).toISOString();
  for (const key of ["SPF", "DMARC", "MX", "DKIM"])
    if (/^(?:\d+ found|Not found|No selector supplied)$/.test(source[key]))
      data[key] = String(source[key]);
  if (outcomes.includes(source.comparison)) data.comparison = source.comparison;
  if (/^\d of \d$/.test(source.coverage))
    data.coverage = String(source.coverage);
  if (
    typeof source.domain === "string" &&
    source.domain.length <= 253 &&
    /^[a-z0-9.-]+\.[a-z]+$/.test(source.domain)
  )
    data.domain = source.domain;
  return data;
}
export function summarize(result, checked, includeDomain) {
  const {
    status,
    headersMs,
    metrics,
    records,
    certificate,
    speed,
    host,
    entries,
  } = result;
  return clean({
    ...metrics,
    status,
    headersMs,
    checked,
    domain: includeDomain ? host : undefined,
    validFrom: certificate?.validFrom,
    validTo: certificate?.validTo,
    ...(records ? { answers: records.length } : {}),
    ...(speed ? { requests: speed.rows.length, pageLoadMs: speed.loadMs } : {}),
    ...(entries && !metrics?.entries ? { entries: entries.length } : {}),
    ...(metrics?.result ? { comparison: metrics.result } : {}),
  });
}
export function readShared(hash) {
  if (!hash.startsWith("#report=") || hash.length > 3000) return null;
  try {
    const raw = JSON.parse(decodeURIComponent(hash.slice(8)));
    const data = clean(raw);
    if (
      !data.checked ||
      Object.keys(data).length < 2 ||
      JSON.stringify(raw) !== JSON.stringify(data)
    )
      return null;
    return data;
  } catch {
    return null;
  }
}
