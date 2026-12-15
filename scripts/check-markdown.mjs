import assert from "node:assert/strict";

const origin = process.argv[2] ?? "http://localhost:8787";
for (const path of ["/", "/features"]) {
  const url = new URL(path, origin);
  for (const accept of [
    "text/markdown",
    "text/markdown, text/html;q=0.8",
    "text/html",
    "*/*",
    "text/markdown;q=0",
    "text/html, text/markdown;q=0.5",
  ]) {
    const response = await fetch(url, { headers: { accept } });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("vary"), /\baccept\b/i);
    const body = await response.text();
    if (
      accept.startsWith("text/markdown") &&
      !accept.includes("markdown;q=0")
    ) {
      assert.match(response.headers.get("content-type"), /^text\/markdown/);
      assert.match(body, /^# /m);
      assert.doesNotMatch(body, /<script|__next_f/);
      assert.equal(
        Number(response.headers.get("x-markdown-tokens")),
        Math.floor(Buffer.byteLength(body) / 4),
      );
      if (path === "/")
        assert.match(response.headers.get("link"), /service-desc/);
    } else {
      assert.match(response.headers.get("content-type"), /^text\/html/);
      assert.match(body, /<html/);
      assert(!response.headers.has("x-markdown-tokens"));
    }
  }
  console.log(path, "passed");
}
const headers = { accept: "text/markdown" };
const head = await fetch(new URL("/", origin), { method: "HEAD", headers });
assert.match(head.headers.get("content-type"), /^text\/markdown/);
assert.equal(await head.text(), "");
const robots = await fetch(new URL("/robots.txt", origin), { headers });
assert.match(robots.headers.get("content-type"), /^text\/plain/);
console.log("HEAD and robots.txt passed");
