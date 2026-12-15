import assert from "node:assert/strict";

const origin = process.argv[2] ?? "http://localhost:8787";
const site = "https://openduty.com";
const app = "https://app.openduty.com";

async function get(path, type = "application/json") {
  const response = await fetch(new URL(path, origin), { redirect: "error" });
  assert.equal(response.status, 200, path);
  assert.equal(response.headers.get("content-type").split(";")[0], type);
  return type === "application/json" ? response.json() : response.text();
}

const guide = await get("/auth.md", "text/markdown");
const resource = await get("/.well-known/oauth-protected-resource");
const server = await get("/.well-known/oauth-authorization-server");
assert.equal(resource.resource, site);
assert.equal(server.issuer, site);
assert.deepEqual(resource.authorization_servers, [server.issuer]);
assert.deepEqual(resource.bearer_methods_supported, ["header"]);
assert.deepEqual(resource.scopes_supported, server.scopes_supported);

const auth = server.agent_auth;
assert.deepEqual(
  JSON.parse(guide.split("```json")[1].split("```")[0]).agent_auth,
  auth,
);
assert.equal(auth.skill, site + "/auth.md");
assert.deepEqual(auth.identity_types_supported, ["automation_agent"]);
assert.deepEqual(auth.automation_agent.credential_types_supported, [
  "bearer_token",
]);
assert.equal(auth.automation_agent.requires_organization_admin, true);

// Check the published contract without provisioning or revoking an agent.
const { paths } = await get(app + "/api/v1/openapi.json");
const registration = "/api/v1/automation-agents";
assert.equal(auth.register_uri, app + registration);
const schema =
  paths[registration].post.requestBody.content["application/json"].schema;
assert.deepEqual(
  resource.scopes_supported,
  schema.properties.scopes.items.enum,
);
const revoke = registration + "/{id}";
assert.equal(auth.automation_agent.revocation_uri_template, app + revoke);
assert.equal(auth.automation_agent.revocation_method, "DELETE");
assert.ok(paths[revoke].delete);
console.log("Auth.md, discovery metadata and OpenAPI agree");
