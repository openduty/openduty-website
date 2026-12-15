import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { load } from "js-yaml";

const origin = process.argv[2] ?? "http://localhost:8787";
const root = "/.well-known/agent-skills/";

async function download(path, type) {
  const url = new URL(path, origin);
  for (const method of ["HEAD", "GET"]) {
    const response = await fetch(url, { method, redirect: "error" });
    assert.equal(response.status, 200, method + " " + url);
    assert.match(response.headers.get("content-type"), type);
    if (method === "GET") return Buffer.from(await response.arrayBuffer());
  }
}

const index = JSON.parse(
  await download(root + "index.json", /^application\/json\b/),
);
assert.equal(
  index.$schema,
  "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
);
assert.ok(Array.isArray(index.skills) && index.skills.length > 0);
for (const skill of index.skills) {
  assert.equal(skill.type, "skill-md");
  const path = root + skill.name + "/SKILL.md";
  assert.equal(skill.url, "https://openduty.com" + path);
  const bytes = await download(path, /^text\/(markdown|plain)\b/);
  assert.equal(
    skill.digest,
    "sha256:" + createHash("sha256").update(bytes).digest("hex"),
  );
  const metadata = load(bytes.toString().split(/^---\r?$/m)[1]);
  assert.equal(metadata.name, skill.name);
  assert.equal(metadata.description, skill.description);
  console.log(skill.name, "verified");
}
assert.equal(
  (await fetch(new URL(root + "missing/SKILL.md", origin))).status,
  404,
);
