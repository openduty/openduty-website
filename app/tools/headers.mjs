export const criteria = [
  ["Strict-Transport-Security", 20, "A max-age of at least 180 days (15552000 seconds) earns 20. A shorter max-age earns 10. Missing, or max-age=0, earns 0."],
  ["Content-Security-Policy", 30, "An enforced policy that restricts scripts without 'unsafe-inline', 'unsafe-eval' or wildcard sources earns 30 (nonces and hashes make 'unsafe-inline' inert). A weaker enforced policy earns 15. A report-only policy earns 5 because it blocks nothing. Missing or empty earns 0."],
  ["Framing", 15, "X-Frame-Options DENY or SAMEORIGIN, or an enforced frame-ancestors directive other than *, earns 15. Otherwise 0."],
  ["X-Content-Type-Options", 10, "nosniff earns 10."],
  ["Referrer-Policy", 10, "no-referrer, same-origin, strict-origin or strict-origin-when-cross-origin earns 10. Missing earns 5 because browsers already default to strict-origin-when-cross-origin. unsafe-url earns 0 and other values earn 5."],
  ["Permissions-Policy", 5, "Any policy earns 5."],
  ["Cross-Origin-Opener-Policy", 5, "same-origin or same-origin-allow-popups earns 5."],
  ["Cross-Origin-Resource-Policy", 5, "same-origin or same-site earns 5."],
];

const bands = [[95, "A+"], [85, "A"], [70, "B"], [55, "C"], [40, "D"], [0, "F"]];

function policies(value) {
  return value
    .split(",")
    .map((policy) =>
      Object.fromEntries(
        policy
          .split(";")
          .map((d) => d.trim().split(/\s+/))
          .filter((d) => d[0])
          .map(([name, ...sources]) => [name.toLowerCase(), sources.map((s) => s.toLowerCase())]),
      ),
    )
    .filter((p) => Object.keys(p).length);
}

function scriptStrength(policy) {
  const sources = policy["script-src"] ?? policy["default-src"];
  if (!sources) return "partial";
  const inert = sources.some((s) => s.startsWith("'nonce-") || s.startsWith("'sha"));
  const weak = sources.some(
    (s) => s === "*" || s === "http:" || s === "data:" || s === "'unsafe-eval'" || (s === "'unsafe-inline'" && !inert),
  );
  return weak ? "partial" : "strong";
}

export function gradeHeaders(get) {
  const rows = [];
  let score = 0;
  const add = (header, points, max, result, finding) => {
    score += points;
    rows.push({ header, result, points: points + " / " + max, finding });
  };

  const hsts = get("strict-transport-security");
  const age = Number(/max-age=(\d+)/i.exec(hsts ?? "")?.[1] ?? 0);
  if (age >= 15552000)
    add("Strict-Transport-Security", 20, 20, "Pass", `max-age ${age} seconds${/includesubdomains/i.test(hsts) ? ", includes subdomains" : ""}.`);
  else if (age > 0)
    add("Strict-Transport-Security", 10, 20, "Weak", `max-age is only ${age} seconds. Use at least 15552000.`);
  else add("Strict-Transport-Security", 0, 20, "Missing", "Browsers may still use plain HTTP on the first visit. Send Strict-Transport-Security with a long max-age.");

  const csp = get("content-security-policy");
  const report = get("content-security-policy-report-only");
  const enforced = csp ? policies(csp) : [];
  if (enforced.length) {
    const strong = enforced.some((p) => scriptStrength(p) === "strong");
    if (strong) add("Content-Security-Policy", 30, 30, "Pass", "An enforced policy restricts script sources.");
    else add("Content-Security-Policy", 15, 30, "Weak", "The policy does not restrict scripts, or allows 'unsafe-inline', 'unsafe-eval' or wildcard sources.");
  } else if (csp !== null && csp.trim() === "")
    add("Content-Security-Policy", 0, 30, "Disabled", "The header is present but empty, so browsers apply no policy.");
  else if (report && policies(report).length)
    add("Content-Security-Policy", 5, 30, "Report-only", "Content-Security-Policy-Report-Only reports violations but blocks nothing. Enforce it once reports are clean.");
  else add("Content-Security-Policy", 0, 30, "Missing", "No policy limits where scripts, frames and other content can load from.");

  const xfo = (get("x-frame-options") ?? "").toUpperCase();
  const ancestors = enforced.map((p) => p["frame-ancestors"]).find(Boolean);
  if (/\b(DENY|SAMEORIGIN)\b/.test(xfo))
    add("Framing", 15, 15, "Pass", "X-Frame-Options " + xfo.trim() + ".");
  else if (ancestors && !ancestors.includes("*"))
    add("Framing", 15, 15, "Pass", "frame-ancestors restricts embedding.");
  else
    add("Framing", 0, 15, xfo || ancestors ? "Weak" : "Missing", xfo.includes("ALLOW-FROM") ? "ALLOW-FROM is obsolete. Use CSP frame-ancestors." : "Other sites can embed this page in a frame. Use frame-ancestors or X-Frame-Options.");

  if ((get("x-content-type-options") ?? "").toLowerCase().trim() === "nosniff")
    add("X-Content-Type-Options", 10, 10, "Pass", "nosniff stops browsers guessing content types.");
  else add("X-Content-Type-Options", 0, 10, "Missing", "Send X-Content-Type-Options: nosniff.");

  const referrer = (get("referrer-policy") ?? "").toLowerCase().trim();
  if (["no-referrer", "same-origin", "strict-origin", "strict-origin-when-cross-origin"].includes(referrer))
    add("Referrer-Policy", 10, 10, "Pass", referrer + ".");
  else if (!referrer)
    add("Referrer-Policy", 5, 10, "Default", "Not set. Browsers default to strict-origin-when-cross-origin.");
  else if (referrer === "unsafe-url")
    add("Referrer-Policy", 0, 10, "Weak", "unsafe-url sends full URLs to other sites.");
  else add("Referrer-Policy", 5, 10, "Partial", referrer + " shares more than necessary.");

  if (get("permissions-policy")) add("Permissions-Policy", 5, 5, "Pass", "Browser features are restricted.");
  else add("Permissions-Policy", 0, 5, "Missing", "Restrict camera, microphone, geolocation and other features you do not use.");

  if (["same-origin", "same-origin-allow-popups"].includes((get("cross-origin-opener-policy") ?? "").toLowerCase().trim()))
    add("Cross-Origin-Opener-Policy", 5, 5, "Pass", "Isolates the browsing context.");
  else add("Cross-Origin-Opener-Policy", 0, 5, "Missing", "Send Cross-Origin-Opener-Policy: same-origin.");

  if (["same-origin", "same-site"].includes((get("cross-origin-resource-policy") ?? "").toLowerCase().trim()))
    add("Cross-Origin-Resource-Policy", 5, 5, "Pass", "Limits who can load this resource.");
  else add("Cross-Origin-Resource-Policy", 0, 5, "Missing", "Send Cross-Origin-Resource-Policy: same-origin where it fits.");

  return {
    metrics: { grade: bands.find(([min]) => score >= min)[1], score: score + " / 100" },
    entries: rows,
  };
}
