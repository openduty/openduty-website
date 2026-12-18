import comparisons from "../app/compare/catalog.json" with { type: "json" };
import providers from "../app/guides/providers.json" with { type: "json" };
import catalog from "../app/tools/catalog.json" with { type: "json" };
import { globSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { sep } from "node:path";

const urls = new Set(
  catalog.map((tool) => "https://openduty.com/tools/" + tool.slug),
);
for (const p of comparisons) urls.add("https://openduty.com/compare/" + p.slug);
for (const p of providers) urls.add("https://openduty.com/guides/" + p.slug);
for (const page of globSync("**/page.{tsx,ts,jsx,js}", { cwd: "app" })) {
  const segments = page.split(sep).slice(0, -1);
  // Skip private folders, parallel slots and routes requiring dynamic parameters.
  if (segments.some((part) => ["_", "@", "["].includes(part[0]))) continue;
  const path = segments
    .filter((part) => !part.startsWith("("))
    .map(encodeURIComponent)
    .join("/");
  urls.add(`https://openduty.com/${path}`);
}

// The last commit touching a page's source folder; omitted when git is unavailable.
const modified = (url) => {
  const dir = new URL(url).pathname.split("/").slice(1, 3).join("/");
  const paths = ["app/" + dir, "app/" + dir.split("/")[0], "app"];
  for (const path of paths) {
    try {
      const date = execFileSync("git", ["log", "-1", "--format=%cs", "--", path], {
        encoding: "utf8",
      }).trim();
      if (date) return `<lastmod>${date}</lastmod>`;
    } catch {
      return "";
    }
  }
  return "";
};
const entries = [...urls]
  .sort()
  .map((url) => `  <url><loc>${url}</loc>${modified(url)}</url>`);
writeFileSync(
  "public/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>
`,
);
