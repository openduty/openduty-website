# auth.md

## OpenDuty agent registration

You are an agent connecting to the hosted OpenDuty incident API or MCP
server. Ask an organization owner or administrator to register your agent.
Only they can use the registration endpoint. OpenDuty issues a scoped bearer
token directly, without an OAuth exchange or a separate claim step.

## Discover registration metadata

Fetch the [protected resource metadata](https://openduty.com/.well-known/oauth-protected-resource)
and follow its issuer to the [authorization server metadata](https://openduty.com/.well-known/oauth-authorization-server).
Both documents are public. Keep credentials off the discovery site.

OpenDuty uses the custom `automation_agent` identity type. Only an authenticated
organization owner or administrator can issue or revoke credentials. If your
client requires automated registration, stop and request administrator provisioning.

```json
{
  "agent_auth": {
    "skill": "https://openduty.com/auth.md",
    "register_uri": "https://app.openduty.com/api/v1/automation-agents",
    "identity_types_supported": [
      "automation_agent"
    ],
    "automation_agent": {
      "credential_types_supported": [
        "bearer_token"
      ],
      "requires_organization_admin": true,
      "revocation_uri_template": "https://app.openduty.com/api/v1/automation-agents/{id}",
      "revocation_method": "DELETE"
    }
  }
}
```

## Register an automation agent

Ask an owner or administrator to open **Automation** in
[OpenDuty](https://app.openduty.com/) and create an agent. For incident
review, request the `viewer` role with only the `read` scope.

An administrator can also provision the agent through the API using their
own authenticated session. For example, this request creates a read-only
agent with a 30-day expiry.

```http
POST https://app.openduty.com/api/v1/automation-agents
Content-Type: application/json

{"name":"incident-review","role":"viewer","scopes":["read"],"expires_in_days":30}
```

The `201 Created` response contains `id`, `name`, and `token`. The token
is shown once. Have the administrator store it in a secret manager and
provide it to your runtime through a secret binding. Keep the agent ID for
rotation and revocation. Never request a person's password or session cookie.

For incident actions, an administrator must grant the `responder` role and
the specific scopes needed. The available action scopes are `ack`, `note`,
`snooze`, and `resolve`. A `202` response with `pending_approval` means a
responder must review the action before it takes effect.

## Use the credential

Send the token only to the OpenDuty API at `https://app.openduty.com/api/v1/`
or the Streamable HTTP MCP endpoint at `https://app.openduty.com/mcp`.
Replace the placeholder below with the runtime secret. Keep it out of URLs,
logs, and chat messages.

```http
GET /api/v1/incidents?state=triggered HTTP/1.1
Host: app.openduty.com
Authorization: Bearer <automation-token>
```

On `401`, stop and ask the administrator to check the token. On `403`,
check the operation and granted scopes before retrying. An automation token
cannot create agents or manage its own credentials.

## Rotate or revoke access

An owner or administrator can use **Automation** or the following API calls.
Replace `{id}` with the agent ID.

- Rotate with `POST https://app.openduty.com/api/v1/automation-agents/{id}/rotate`.
  The old token stops working immediately. Update the runtime secret.
- Revoke with `DELETE https://app.openduty.com/api/v1/automation-agents/{id}`.
  Remove the revoked token from the runtime.

See the [automation agent guide](https://github.com/openduty/openduty/blob/main/guides/automation-agents.md),
[API description](https://app.openduty.com/api/v1/openapi.json), and
[MCP guide](https://github.com/openduty/openduty/blob/main/guides/mcp.md).
