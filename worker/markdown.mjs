import { agent } from "../app/agent.mjs";
import { search } from "./search.mjs";
import pages from "./pages.json" with { type: "json" };

const frontMatter = [
  "---",
  "agent:",
  ...Object.entries(agent).map(
    ([key, value]) => `  ${key}: ${JSON.stringify(value)}`,
  ),
  "---",
  "",
].join("\n");

function prefersMarkdown(accept) {
  const qualities = new Map();
  for (const range of accept.split(",")) {
    const [type, ...parameters] = range
      .toLowerCase()
      .split(";")
      .map((part) => part.trim());
    const q = parameters.find((part) => part.startsWith("q="));
    qualities.set(type, q ? Number(q.slice(2)) : 1);
  }
  const markdown = qualities.get("text/markdown");
  const html =
    qualities.get("text/html") ??
    qualities.get("text/*") ??
    qualities.get("*/*") ??
    0;
  return markdown > 0 && markdown <= 1 && markdown >= html;
}

const markdownWorker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const route = url.pathname;
    if (route === "/.well-known/search") return search(request, url);
    const asset = await env.ASSETS.fetch(request);
    if (
      !Object.hasOwn(pages, route) ||
      !["GET", "HEAD"].includes(request.method)
    ) {
      return asset;
    }

    const headers = new Headers(asset.headers);
    headers.append("Vary", "Accept");
    if (
      !prefersMarkdown(request.headers.get("Accept") ?? "") ||
      ![200, 304].includes(asset.status)
    ) {
      return new Response(asset.body, { status: asset.status, headers });
    }

    await asset.body?.cancel();
    const markdown = frontMatter + pages[route];
    // HTML validators and byte lengths do not apply to the Markdown variant.
    for (const name of [
      "ETag",
      "Last-Modified",
      "Content-Length",
      "Content-Encoding",
      "Accept-Ranges",
    ]) {
      headers.delete(name);
    }
    headers.set("Content-Type", "text/markdown; charset=utf-8");
    const bytes = new TextEncoder().encode(markdown).length;
    headers.set("x-markdown-tokens", String(Math.floor(bytes / 4)));
    return new Response(request.method === "HEAD" ? null : markdown, {
      headers,
    });
  },
};

export default markdownWorker;
