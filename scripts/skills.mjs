import { createHash } from "node:crypto";
import { globSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { load } from "js-yaml";

const directory = "public/.well-known/agent-skills";
const files = globSync("*/SKILL.md", { cwd: directory }).sort();
if (!files.length) throw new Error("No public agent skills found");

const skills = files.map((file) => {
  const bytes = readFileSync(`${directory}/${file}`);
  const match = bytes
    .toString("utf8")
    .match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match || !match[2].trim())
    throw new Error(`Missing metadata or instructions in ${file}`);
  const { name, description } = load(match[1]) ?? {};
  if (
    name !== basename(dirname(file)) ||
    name.length > 64 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) ||
    typeof description !== "string" ||
    !description.trim() ||
    description.length > 1024
  ) {
    throw new Error(`Invalid skill name or description in ${file}`);
  }
  return {
    name,
    type: "skill-md",
    description,
    url: `https://openduty.com/.well-known/agent-skills/${name}/SKILL.md`,
    digest: "sha256:" + createHash("sha256").update(bytes).digest("hex"),
  };
});

const index = {
  $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
  skills,
};
writeFileSync(`${directory}/index.json`, JSON.stringify(index, null, 2) + "\n");
