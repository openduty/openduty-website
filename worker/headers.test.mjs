import test from "node:test";
import assert from "node:assert/strict";
import { gradeHeaders, criteria } from "../app/tools/headers.mjs";
import { calculate } from "./diagnostics.mjs";

const grade = (h) =>
  gradeHeaders((name) => (name in h ? h[name] : null));
const row = (r, header) => r.entries.find((e) => e.header === header);
const strong = {
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=()",
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-resource-policy": "same-site",
};

test("criteria total 100 and a complete set earns A+", () => {
  assert.equal(criteria.reduce((n, [, p]) => n + p, 0), 100);
  const r = grade(strong);
  assert.deepEqual(r.metrics, { grade: "A+", score: "100 / 100" });
});

test("no headers is an F, with Referrer-Policy partial credit", () => {
  const r = grade({});
  assert.equal(r.metrics.grade, "F");
  assert.equal(r.metrics.score, "5 / 100");
  assert.equal(row(r, "Referrer-Policy").result, "Default");
});

test("report-only and disabled policies are not enforced", () => {
  const reportOnly = grade({ "content-security-policy-report-only": "default-src 'self'" });
  assert.equal(row(reportOnly, "Content-Security-Policy").result, "Report-only");
  assert.equal(row(reportOnly, "Content-Security-Policy").points, "5 / 30");
  const empty = grade({ "content-security-policy": "  " });
  assert.equal(row(empty, "Content-Security-Policy").result, "Disabled");
  assert.equal(row(empty, "Content-Security-Policy").points, "0 / 30");
  const both = grade({
    "content-security-policy": "default-src 'self'",
    "content-security-policy-report-only": "default-src 'none'",
  });
  assert.equal(row(both, "Content-Security-Policy").points, "30 / 30");
});

test("weak policies, short HSTS and framing alternatives", () => {
  for (const policy of [
    "script-src 'self' 'unsafe-inline'",
    "default-src *",
    "script-src 'self' 'unsafe-eval'",
    "frame-ancestors 'none'",
  ])
    assert.equal(row(grade({ "content-security-policy": policy }), "Content-Security-Policy").points, "15 / 30", policy);
  const nonce = grade({ "content-security-policy": "script-src 'nonce-abc' 'unsafe-inline'" });
  assert.equal(row(nonce, "Content-Security-Policy").points, "30 / 30");
  assert.equal(row(grade({ "strict-transport-security": "max-age=300" }), "Strict-Transport-Security").points, "10 / 20");
  assert.equal(row(grade({ "strict-transport-security": "max-age=0" }), "Strict-Transport-Security").result, "Missing");
  assert.equal(row(grade({ "x-frame-options": "SAMEORIGIN" }), "Framing").points, "15 / 15");
  assert.equal(row(grade({ "x-frame-options": "ALLOW-FROM https://a.example" }), "Framing").points, "0 / 15");
  assert.equal(row(grade({ "content-security-policy": "default-src 'self'; frame-ancestors *" }), "Framing").points, "0 / 15");
});

test("SLO error budget: zero burn, overrun and invalid input", () => {
  const run = (o) => calculate({ tool: "slo", target: 99.9, windowDays: 30, elapsedDays: 10, downtimeMinutes: 0, ...o }).metrics;
  const zero = run({});
  assert.equal(zero.downtimeBudgetMinutes, 43.2);
  assert.equal(zero.remainingMinutes, 43.2);
  assert.equal(zero.burnRate, 0);
  assert.equal(zero.status, "On track");
  const fast = run({ downtimeMinutes: 30 });
  assert.equal(fast.burnRate, 2.08);
  assert.equal(fast.status, "Burning faster than the budget allows");
  assert.equal(fast.projectedDowntimeMinutes, 90);
  const over = run({ downtimeMinutes: 50 });
  assert.equal(over.remainingMinutes, -6.8);
  assert.equal(over.status, "Overrun");
  for (const bad of [{ target: 0 }, { target: 100 }, { target: -1 }, { target: 101 }, { elapsedDays: 0 }, { elapsedDays: 31 }, { windowDays: 0 }, { downtimeMinutes: -5 }, { target: "99" }])
    assert.throws(() => run(bad), bad.toString());
});
