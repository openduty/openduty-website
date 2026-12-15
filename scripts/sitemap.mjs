import { globSync, writeFileSync } from "node:fs";
import { sep } from "node:path";

const urls = new Set();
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

const entries = [...urls].sort().map((url) => `  <url><loc>${url}</loc></url>`);
writeFileSync("public/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>
`);
