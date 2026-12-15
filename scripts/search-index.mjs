import { readFileSync, writeFileSync } from "node:fs";
import domino from "@mixmark-io/domino";
// Build short, linkable passages from rendered content, including text outside headings.
function passages(main, url, document) {
  const sections = [];
  let section = {
    heading: document.title,
    url,
    text: document.querySelector('meta[name="description"]')?.content ?? "",
  };
  function visit(node) {
    if (node.nodeType === 3) section.text += " " + node.data;
    if (/^H[1-6]$/.test(node.tagName)) {
      if (section.text.trim()) sections.push(section);
      const id = node.closest("[id]")?.id;
      section = {
        heading: node.textContent.trim(),
        url: node.closest("a")?.href ?? (id ? url + "#" + id : url),
        text: "",
      };
      return;
    }
    for (const child of Array.from(node.childNodes)) visit(child);
  }
  visit(main);
  sections.push(section);
  return sections.map(({ text, ...rest }) => ({
    ...rest,
    text: text.replace(/\s+/g, " ").trim(),
  }));
}

const sitemap = readFileSync("out/sitemap.xml", "utf8");
const sectionsIndex = [];
for (const [, url] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const { pathname } = new URL(url);
  const file = pathname === "/" ? "/index" : pathname;
  const document = domino.createDocument(
    readFileSync(`out${file}.html`, "utf8"),
  );
  const main = document.querySelector("main");
  if (!main) throw new Error(`Missing main content on ${url}`);
  for (const node of Array.from(
    main.querySelectorAll(
      'nav, svg, script, style, [aria-hidden=true], [aria-label="Example monitoring dashboard"]',
    ),
  )) {
    node.remove();
  }
  for (const br of Array.from(main.querySelectorAll("br"))) {
    br.parentNode.insertBefore(document.createTextNode(" "), br);
  }
  for (const link of Array.from(main.querySelectorAll("a[href]"))) {
    link.href = new URL(link.getAttribute("href"), url).href;
  }
  sectionsIndex.push(...passages(main, url, document));
}
if (!sectionsIndex.length) throw new Error("Empty search index");
writeFileSync("worker/search-index.json", JSON.stringify(sectionsIndex));
