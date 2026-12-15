export const agent = {
  tools: "https://openduty.com/tools/agents",
  openapi: "https://openduty.com/tools/openapi.json",
  mcp: "https://openduty.com/mcp",
  instructions:
    "Search this site with keywords or natural-language queries instead of crawling individual pages. Results are returned in Markdown.",
  endpoint: "https://openduty.com/.well-known/search?q={query}",
  method: "GET",
  documentation:
    "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/",
};
