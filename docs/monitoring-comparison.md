# OpenDuty compared with ten monitoring and alerting systems

Reviewed December 12, 2026 against [OpenDuty 9411194](https://github.com/openduty/openduty/tree/941119416600edc8598e82c806dd9d3c2f6a38d1) and the [project wiki](https://github.com/openduty/openduty/wiki). The ten products cover on-call response, uptime monitoring, observability and self-hosted alerting. This is a representative shortlist, not a market-share ranking. Vendor links describe documented capabilities, some of which require paid plans. I reviewed documentation and OpenDuty source without running paid product trials.

## What to build first

**Start with dependency-aware paging.** If the primary database fails and five services report errors, the database team needs an immediate page. The other five teams need visibility and a page if their own service still fails after the database recovers. Today a team can implement inhibition in Alertmanager before forwarding alerts, but this leaves checks generated inside OpenDuty outside that policy.

**Next, support multi-step HTTP checks.** A school login page can return HTTP 200 while students cannot submit applications. A short sequence that signs in, submits a test application and checks its receipt catches failures a homepage check misses. Start with HTTP and JSON. Keep full browser execution in an external worker to preserve the existing [agent execution model](https://github.com/openduty/openduty/blob/main/guides/external-checks.md).

**Then add private status pages.** An internal IT team could share incident updates with staff without publishing the service inventory or giving everyone access to the operations console.

## Evidence by product

Each row identifies a native capability I could not find in the reviewed OpenDuty version. External tools can cover some gaps today.

| Product and primary source | What it offers | Closest OpenDuty capability and remaining gap |
| --- | --- | --- |
| [Prometheus Alertmanager](https://prometheus.io/docs/alerting/latest/alertmanager/) | Inhibition rules mute matching target notifications while a source alert fires. | [Alert rules](https://github.com/openduty/openduty/blob/main/guides/alert-rules.md) match incoming fields, route, group or drop. They lack a condition based on another active incident. |
| [Zabbix](https://www.zabbix.com/documentation/current/en/manual/config/triggers/best_practices/dependencies) | Trigger dependencies prevent downstream actions during an upstream failure. | [Confirmation across agents](https://github.com/openduty/openduty/blob/main/guides/agents.md) checks agreement about one target. It does not express a dependency between distinct targets. |
| [Grafana Cloud](https://grafana.com/docs/grafana-cloud/observe-and-act/testing/synthetic-monitoring/create-checks/checks/multihttp/) | MultiHTTP checks test several URLs in a single run. | Individual HTTP checks have assertions. A linked sequence with shared state and step timings currently needs an external runner. |
| [New Relic](https://docs.newrelic.com/docs/synthetics/synthetic-monitoring/scripting-monitors/write-synthetic-api-tests/) | Scripted API monitors run custom request logic from a built-in editor. | [Plugin recipes](https://github.com/openduty/openduty/blob/main/guides/building-plugins.md) support custom logic, but users run and schedule it elsewhere. |
| [Datadog](https://docs.datadoghq.com/synthetics/browser_tests/test_results/) | Browser test results include per-step screenshots, timing and diagnostic evidence. | External checks accept results and details. A browser step viewer with screenshots and failure history is missing. |
| [Pingdom](https://docs.pingdom.com/) | Transaction checks support scripts and recorded browser actions. | No built-in recorder or scheduled browser journey playback was evident in the [check catalog](https://github.com/openduty/openduty/wiki/Monitoring-and-Checks). |
| [Better Stack](https://betterstack.com/docs/uptime/password-protected-status-page/) | Status page access can require SSO, an IP allowlist or a password. | OpenDuty supports [operator SSO](https://github.com/openduty/openduty/blob/main/guides/authentication.md) and public status pages. Per-page audience policies are missing. |
| [UptimeRobot](https://help.uptimerobot.com/en/articles/11361463-uptimerobot-password-protected-status-pages) | Password-protected status pages for selected audiences. | [Publishing and custom domains](https://github.com/openduty/openduty/blob/main/guides/integrations.md#status-pages) do not provide a built-in viewer access gate. A reverse proxy can provide one today. |
| [PagerDuty](https://support.pagerduty.com/actions/lang-do/docs/create-a-slack-channel-for-an-incident) | Incident workflows can create a dedicated Slack channel. | [Slack actions](https://github.com/openduty/openduty/blob/main/guides/slack-chatops.md) cover acknowledgment and resolution. A team still needs custom automation to create an incident room and attach its link. |
| [Dynatrace](https://docs.dynatrace.com/latest/intelligence/auto-adaptive-threshold) | Automatic thresholds adapt to each monitored entity. | [SLO burn alerts](https://github.com/openduty/openduty/blob/main/guides/slos.md) and fixed limits track explicit targets. No learned per-check baseline for unusual latency was evident. |

## Suggested acceptance tests

1. **Dependency rules.** Simulate one upstream failure and five downstream failures. Send one initial page, preserve all observations and show why pages were held. Re-evaluate immediately on recovery or expiry, page remaining failures once and reject circular dependencies. Never hold an unrelated incident.
2. **HTTP journeys.** Pass a value from a login response into the next request, assert a JSON result and identify the first failing step with timing. Redact secrets from history. Verify a failed second step can trigger the existing regional confirmation and paging policy.
3. **Private status.** Start with signed-in organization members. Apply the same audience check to HTML, JSON, custom domains and subscriptions. Confirm a removed member loses access and stops receiving updates.
4. **Incident coordination.** Open one Slack channel per qualifying incident, link the runbook and keep retries from creating duplicates. A failed Slack action must leave paging intact.
5. **Adaptive alerts.** Show a proposed latency threshold alongside observed values before enabling pages. Compare false positives and missed incidents with the current fixed threshold over a representative period.

A separate operations improvement is [Terraform provisioning](https://grafana.com/docs/grafana/latest/alerting/set-up/provision-alerting-resources/terraform-provisioning/). OpenDuty has a [REST API](https://github.com/openduty/openduty/wiki/API-Overview). I found no first-party provider in the reviewed project. Validate demand for import, drift detection and reviewed configuration changes before maintaining a provider.

## Already covered or in progress

Distributed quorum, maintenance windows, heartbeat checks, swaps, escalation policies, public subscriber updates, incident reviews and optional root-cause drafts already appear in the [wiki](https://github.com/openduty/openduty/wiki) or [guides](https://github.com/openduty/openduty/tree/main/guides). Native mobile apps are [already tracked](https://github.com/openduty/openduty/issues?q=is%3Aissue+%22Mobile+apps%22). The [installable web app and Web Push](https://github.com/openduty/openduty/blob/main/guides/push-and-mobile.md) are available today.

The first-alert documentation gap is tracked separately in [issue #94](https://github.com/openduty/openduty/issues/94).
