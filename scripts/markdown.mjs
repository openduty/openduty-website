import { globSync, readFileSync, writeFileSync } from "node:fs";
import TurndownService from "turndown";
import { tables } from "turndown-plugin-gfm";

const converter = new TurndownService({
  headingStyle: "atx",
  codeBlockStyle: "fenced",
});
converter.use(tables);
converter.remove(["script", "style", "svg", "template", "title"]);
converter.remove(
  (node) =>
    node.getAttribute("aria-hidden") === "true" ||
    node.getAttribute("aria-label") === "Example monitoring dashboard",
);
converter.addRule("decorativeImages", {
  filter: (node) => node.nodeName === "IMG" && !node.getAttribute("alt"),
  replacement: () => "",
});
converter.addRule("buttons", {
  filter: "button",
  replacement: (text) => text + " ",
});
converter.addRule("codeBlock", {
  filter: "pre",
  replacement: (_, node) => "\n\n```\n" + node.textContent.trim() + "\n```\n\n",
});
converter.addRule("links", {
  filter: "a",
  replacement(content, node) {
    const href = node.getAttribute("href");
    if (!href) return content;
    // Feature cards wrap a heading and a paragraph in a single link.
    const [label, ...body] = content.trim().split(/\n{2,}/);
    const link = "[" + label.replace(/^#+ /, "") + "](" + href + ")";
    return body.length
      ? "\n\n### " + link + "\n\n" + body.join("\n\n") + "\n\n"
      : link + " ";
  },
});
converter.addRule("lineBreak", { filter: "br", replacement: () => " " });

const pages = {};
for (const file of globSync("**/*.html", { cwd: "out" })) {
  if (file.startsWith("_") || file === "404.html" || file === "500.html")
    continue;
  const route = file === "index.html" ? "/" : "/" + file.slice(0, -5);
  const html = readFileSync("out/" + file, "utf8");
  pages[route] = converter.turndown(html).replace(/ +$/gm, "") + "\n";
}
writeFileSync("worker/pages.json", JSON.stringify(pages));
