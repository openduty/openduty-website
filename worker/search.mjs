import sections from "./search-index.json" with { type: "json" };

function markdown(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/markdown; charset=utf-8", ...headers },
  });
}

const stopWords = new Set(
  "a an and are can do does for how i in is it of on or set up the to what where with".split(
    " ",
  ),
);
function words(text) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

const passages = sections.map(({ heading, url, text }) => ({
  heading,
  url,
  text,
  headingWords: new Set(words(heading)),
  tokens: new Set(words(text + " " + new URL(url).hash)),
}));

export function search(request, url) {
  if (request.method !== "GET")
    return markdown("Use GET.", 405, { Allow: "GET" });
  const query = url.searchParams.get("q")?.replace(/\s+/g, " ").trim();
  if (!query || query.length > 256)
    return markdown("Provide a q parameter of 1–256 characters.", 400);

  const terms = [...new Set(words(query))].filter(
    (word) => !stopWords.has(word),
  );
  const results = passages
    .map((passage) => ({
      ...passage,
      score: terms.reduce(
        (score, term) =>
          score +
          (passage.headingWords.has(term)
            ? 1.5
            : Number(passage.tokens.has(term))),
        0,
      ),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ heading, url, text }) => `## [${heading}](${url})\n\n${text}`);

  const safeQuery = query.replace(/[\\`*_[\]<>"]/g, "\\$&");
  return markdown(
    `# Search results for: "${safeQuery}"\n\n${results.join("\n\n") || "No matching pages."}\n`,
    200,
    { "Accept-Query": "text/plain" },
  );
}
