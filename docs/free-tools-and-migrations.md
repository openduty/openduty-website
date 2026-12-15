# OpenDuty free tools and migration roadmap

Proposed scope · 15 December 2026 · Website and OpenDuty core

Start with the cron and heartbeat simulator and the postmortem generator. Both can deliver a useful result without an account or a new server. In parallel, build the shared monitor import preview and prove it with UptimeRobot. Hold the multi-region launch until three independent locations return real measurements.

## Delivery sequence

Each row is a separately testable work item. Sizes express relative engineering effort. Small means one existing surface, medium means a new workflow or adapter, large means cross-service work or new persistence.

| Order | Work | Owner | Size | Prerequisite |
| --- | --- | --- | --- | --- |
| 1 | Cron preview and heartbeat simulation | Website | M | Existing cron parser and heartbeat semantics |
| 1 | Postmortem template and export | Website | S | Existing review format |
| 1 | Monitor import plan, validation and apply | Core | L | Tenant, service and agent mapping |
| 2 | Static status page generator | Website | M | Shared safe export utilities |
| 2 | UptimeRobot importer and guide | Core + website | M | Import plan |
| 2 | Probe coordinator and regional result contract | Core + infrastructure | L | [Probe issue #128](https://github.com/openduty/openduty/issues/128), deployed pilot |
| 3 | Regional TLS, then DNS comparison | Website + probe | M each | Coordinator, DNS record support for DNS launch |
| 3 | Better Stack importer and guide | Core + website | M | Import plan and safe heartbeat activation |
| 3 | Uptime Kuma compatibility study, importer and guide | Core + website | S then M | Sanitized fixtures for each supported version and database |

## Public tools

Keep direct access through the searchable Free Tools directory. Use the existing catalog, sitemap, Markdown output, API discovery, OpenAPI and MCP. Preserve existing tool IDs and default responses. Make new operations available to agents with the same validation, limits and examples. Return structured data and export text, with no automatic publishing or account creation. Keep all primary actions available without signing in. Offer a relevant follow-up at [OpenDuty](https://app.openduty.com) after the result.

### 1. Cron expression and heartbeat tester

Extend `/tools/cron-tester` with two linked views. Start with a five-field expression, an IANA timezone defaulting to UTC and a reference time. Show the next five runs, local offsets, UTC equivalents and gaps. Explain invalid fields and daylight-saving transitions using actual preview dates.

Let users set interval, grace and optional maximum duration, then simulate start, success, failure and a missing completion on a clock they can advance. Show the first alert time and why it fires. Offer a copyable shell example using placeholder environment variables. Keep the simulation local in the browser. The agent version accepts synthetic event times only. Defer a live disposable ping receiver.

**Acceptance** — A success at 12:00 with a 10-minute interval and two minutes of grace sets a 12:12 deadline. A 12:10 start leaves that deadline intact. Failure alerts immediately. Test overruns and recovery against core's `guides/heartbeats.md`. A weekday schedule spanning a weekend must warn about variable gaps before suggesting any fixed interval. Cover both DST transitions. Never ask for a real ping token.

### 2. Incident postmortem generator

Add `/tools/incident-postmortem-generator` with a blank Markdown template available immediately, a fictional worked example and an editable form. Match core's `guides/runbooks-and-reviews.md` headings. Capture service, severity, impact, UTC event timeline, contributing causes, what went well and poorly, and actions with owner and due date. Calculate time to acknowledge and resolve from explicit events. Allow unknowns.

**Acceptance** — Copy and download Markdown with stable event ordering. Flag impossible dates, leave missing durations blank and escape table delimiters and embedded markup. Include an explicit public preview that omits internal notes and responder identities by default. Keep browser drafts in memory. No draft text in analytics, share URLs or application logs.

### 3. Public status page generator

Add `/tools/status-page-generator`. Enter a title, components, operational states, optional maintenance and public incident updates. Preview the most severe active state with an accessible text label, timestamps and a last-updated time. Export a self-contained HTML snapshot and portable JSON. Include a short static-hosting walkthrough and a link to create a continuously updated page in OpenDuty.

**Acceptance** — Open the download offline with no external assets or scripts. Test mixed states, maintenance, a resolved incident, keyboard navigation and hostile input rendered as plain text. Label the snapshot as static. Export only explicitly selected public fields. Exclude subscriber lists, live polling, anonymous hosting and custom domains.

### 4. Regional SSL/TLS and DNS propagation

Upgrade `/tools/ssl-checker` and `/tools/dns-propagation` in place. Today comparing Google and Cloudflare resolvers alone gives no geographic coverage. The local probe supports TLS and combined system A/AAAA lookups. Deploy and verify Frankfurt, New Jersey and Singapore before offering those choices.

1. Add an authenticated coordinator with an operator-managed location list, health checks, bounded execution and private credentials. Separate anonymous checks from tenant agents. Accept only validated public targets. Recheck resolved destinations at connection time. Never accept arbitrary probe URLs.
2. Keep the fast single check as default. Offer up to three healthy regions. Charge quota per region and resolver, enforce a global budget, cap concurrent jobs and return partial results within a proposed ten-second deadline. Expose observation time and any cache age.
3. For TLS, show region, endpoint IP, handshake time, hostname and chain verification, leaf subject, issuer, SANs, SHA-256 fingerprint, UTC valid-from and valid-until dates and time to expiry. Extend the probe for missing fields. Show a presented invalid certificate as untrusted when available. Never infer trust from successful retrieval.
4. For DNS, add typed queries with answer sets, TTLs, response codes, resolver identity and elapsed time. Start with A, AAAA and CNAME, then TXT, MX, NS and CAA. Choose one resolver per run across locations for comparison. Support Cloudflare and Google first. Keep custom public nameservers on the existing DNS lookup until the probe supports equivalent validation and limits. Label recursive resolvers and authoritative answers separately.
5. Compare normalized sets independently of ordering and TTL. Distinguish no data, NXDOMAIN, SERVFAIL, target timeout and unavailable probe. Geo-routing and cache differences can be legitimate. Report agreement among responding locations with coverage counts. Avoid a global propagation percentage.

**Acceptance** — Exercise two matching results and one offline region, reordered records, distinct valid CDN certificates, expired certificates and complete probe outage. A single responding region cannot establish agreement. Verify browser, REST and MCP parity. Disable regional mode independently if capacity or cost exceeds the pilot budget.

## Native migration path

Extend `internal/importer` and `cmd/openduty/import.go` in OpenDuty core. The existing on-call model and schedule diff do not cover monitoring definitions. Start CLI-first with a shared plan format that a future dashboard can render. The following capabilities are proposed.

### Shared preview and apply

- Read a local bundle or collect locally with a least-privilege provider token. Keep credentials out of arguments, logs, reports and the website. Strip secrets before serializing. Treat credential-bearing URLs, headers, request bodies and private targets as requiring operator review.
- Normalize source instance, team, object ID, name, kind, target, interval, timeout, assertions, paused state and heartbeat timing. Map each item to an organization, service, escalation policy and explicit agent selector. Show matched agent count. An empty selector can match every agent.
- Start with plain HTTP(S) GET checks, explicit supported status assertions and TCP checks. Validate against core check configuration and capacity limits. Require exact semantics or mark the item for manual work. Never drop assertions silently, round intervals silently or enable a paused monitor.
- Make dry run write-free. Report create, unchanged, conflict, manual and unsupported counts, with reasons and redacted per-item diffs. Block apply on incomplete pagination or stale plans. Require explicit selection for partial imports.
- Apply approved checks disabled in a tenant transaction. Use a unique key across tenant, provider, source instance or account, team and object ID. Store a run manifest. Repeating the plan creates no duplicates. Protect local edits and never delete objects missing from a subsequent export.
- Validate a small batch using a non-paging test route. Compare observed status, cadence and expected failure behavior with the source. Enable production routing only after review. Keep source checks available through cutover. Rollback restores source routing and disables only unchanged objects created by that run. Flag later edits for review.

**Release tests** — Replay sanitized multi-page fixtures, permission failures, rate limits, interrupted reads, duplicate names, two tenants with identical source IDs, changed source settings and rollback after local edits. Test a real disposable destination with a controlled failure and recovery. No source writes. Exclude historical uptime, incidents, subscribers, notification secrets and automatic recreation of escalation rules.

### Provider-specific guide briefs

Publish each guide alongside a tested importer version. Include a sanitized fixture, exact tested commands, expected preview counts, unsupported mappings, cutover checks and rollback. These are editorial outlines until those tests pass.

| Proposed guide | Collection and first supported mappings | Cutover example |
| --- | --- | --- |
| `/guides/migrate-from-uptimerobot` | Read [UptimeRobot v3](https://uptimerobot.com/blog/introducing-the-uptimerobot-v3-api/) via GET /monitors with cursor pagination. Verify account access before collection. Map simple web and TCP monitors. Flag keyword rules until matching behavior is proven. | Compare one active endpoint and one paused monitor. Verify cadence and status expectations, trigger a controlled failure, then switch notifications. |
| `/guides/migrate-from-better-stack` | Select a team and enumerate [monitors](https://betterstack.com/docs/uptime/api/list-all-existing-monitors/) and [heartbeats](https://betterstack.com/docs/uptime/api/list-all-existing-hearbeats/) separately. Follow pagination only on the trusted provider origin. Map interval and grace only where equivalent. | Preview team totals. Create a fresh OpenDuty ping URL at activation, display it once, update the job secret and verify both destinations before retiring the old ping. Defer heartbeat creation if safe staging is unavailable. |
| `/guides/migrate-from-uptime-kuma` | Detect version and storage engine first. The [missing backup menu report](https://github.com/louislam/uptime-kuma/issues/6857) makes a universal JSON workflow unreliable. Start with a version-pinned local read-only SQLite snapshot adapter that exports allowlisted fields. Gate other formats on fixtures. | Verify a restorable backup using the [upstream migration guidance](https://github.com/louislam/uptime-kuma/wiki/Migration-From-v2-To-v3). Compare enabled and paused counts. Review private targets against the chosen local agent. Keep push monitors and dependencies manual initially. Never upload the database. |

### Discovery and measurement

Use one canonical page per task. Provide an immediately usable example, readable output, limitations and links to the relevant guide and product workflow. Keep result URLs and user data out of indexing. Link the SSL and DNS pages to monitor migration, cron to heartbeat migration and the postmortem template to status communication.

Treat “UptimeRobot free tier alternative” and “Better Stack per seat pricing alternative” as search hypotheses. Answer them in guide sections about monitor limits, check frequency, team access and migration effort. Verify and date any pricing claims against provider pages before publication. Avoid duplicate keyword landing pages.

Compare the four weeks before each release with the next four weeks for existing pages. For new pages establish a first-month baseline. Track organic impressions and clicks, successful runs per start, exports per completed run, and clicks to OpenDuty. Separate browser, API and MCP usage. For migrations, measure preview completion, unsupported share, successful activation and rollback in opt-in pilots. Collect aggregate counts only. Review regional cost per completed comparison and partial-result rate before adding locations.
