import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import domino from "@mixmark-io/domino";
import tools from "../app/tools/catalog.json" with { type: "json" };

import { reporter } from "../worker/reporter.mjs";

const origin = "https://openduty.com";
const paths = new Map();
const urls = [
  ...readFileSync("out/sitemap.xml", "utf8").matchAll(/<loc>(.*?)<\/loc>/g),
].map((m) => m[1]);
for (const url of urls) {
  const { pathname } = new URL(url);
  assert.equal(url, origin + pathname);
  const doc = domino.createDocument(
    readFileSync(
      "out" + (pathname === "/" ? "/index" : pathname) + ".html",
      "utf8",
    ),
  );
  assert.deepEqual(
    Array.from(doc.querySelectorAll('link[rel="canonical"]'), (n) =>
      n.getAttribute("href"),
    ),
    [url],
    pathname,
  );
  const blocks = Array.from(
    doc.querySelectorAll('script[type="application/ld+json"]'),
    (n) => JSON.parse(n.textContent),
  );
  for (const b of blocks) {
    assert.equal(b["@context"], "https://schema.org");
    if (b["@type"] === "FAQPage")
      for (const q of b.mainEntity) {
        assert.ok(
          doc.querySelector("section details") &&
            Array.from(doc.querySelectorAll("details")).some(
              (n) =>
                n.textContent.includes(q.name) &&
                n.textContent.includes(q.acceptedAnswer.text),
            ),
        );
      }
    else assert.equal(b.url, url);
  }
  if (tools.some((t) => "/tools/" + t.slug === pathname)) {
    assert.ok(
      blocks.some((b) => b["@type"] === "WebApplication"),
      pathname,
    );
    assert.ok(doc.querySelector('main a[href^="/features#"]'), pathname);
  }
  if (/^\/(guides|compare)\//.test(pathname))
    assert.ok(
      blocks.some((b) => b["@type"] === "TechArticle"),
      pathname,
    );
  if (pathname.startsWith("/compare/"))
    assert.ok(
      blocks.some((b) => b["@type"] === "FAQPage"),
      pathname,
    );
  paths.set(pathname, doc);
}
assert.equal(paths.size, urls.length);
const methodology = await reporter(new Request(origin + "/status/methodology"));
paths.set(
  "/status/methodology",
  domino.createDocument(await methodology.text()),
);
const report = await reporter(
  new Request(origin + "/status"),
  async () => Response.json({ services: [] }),
  null,
);
assert.equal(report.status, 200);
paths.set("/status", domino.createDocument(await report.text()));
for (const [path, page] of paths) {
  for (const a of page.querySelectorAll("a[href]")) {
    const to = new URL(a.getAttribute("href"), origin + path);
    if (
      to.origin !== origin ||
      to.pathname.startsWith("/api/") ||
      to.pathname === "/tools/openapi.json"
    )
      continue;
    assert.ok(
      paths.has(to.pathname) || existsSync("out" + to.pathname),
      path + " links to missing " + to.href,
    );
    if (to.hash && paths.has(to.pathname))
      assert.ok(
        paths.get(to.pathname).getElementById(to.hash.slice(1)),
        path + " links to missing " + to.href,
      );
  }
}
for (const t of tools)
  assert.ok(
    paths.get("/features").querySelector('a[href="/tools/' + t.slug + '"]'),
    t.slug,
  );
console.log(
  "Verified canonical URLs, schemas and internal links across " +
    paths.size +
    " pages.",
);
