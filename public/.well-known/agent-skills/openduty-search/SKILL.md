---
name: openduty-search
description: Find and cite OpenDuty product information when someone asks about monitoring features, on-call schedules, deployment options or pricing.
---

# Search OpenDuty

Send a GET request to `https://openduty.com/.well-known/search?q={query}` with a URL-encoded query of 1 to 256 characters. Use public product terms only. Keep customer names, incident details and credentials out of the query.

For example, to find how shift swaps work, request [on-call schedules](https://openduty.com/.well-known/search?q=on-call%20schedules). The response contains ranked Markdown excerpts and links to the matching sections.

Follow the most relevant link with `Accept: text/markdown` to check the surrounding context. When a link includes a fragment, use it in the citation. Distinguish hosted and self-hosted options when reporting prices or availability.

If there are no matches, try a shorter product term such as `rotations`. If the site still lacks the answer, say which detail you could not verify. An empty result alone does not establish that a feature is unavailable.
