export const origin = "https://openduty.com";
export function canonical(path: string) {
  return { alternates: { canonical: origin + path } };
}
export function JsonLd({ value }: { value: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          ...value,
        }).replace(/</g, "\\u003c"),
      }}
    />
  );
}
export function ArticleData({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}) {
  return (
    <JsonLd
      value={{
        "@type": "TechArticle",
        headline: title,
        description,
        url: origin + path,
        author: { "@type": "Organization", name: "OpenDuty", url: origin },
      }}
    />
  );
}
export function Questions({ items }: { items: [string, string][] }) {
  return (
    <section className="mt-12 border-t border-line pt-8">
      <h2 className="mb-4 text-2xl font-semibold tracking-tight">
        Frequently asked questions
      </h2>
      {items.map(([question, answer]) => (
        <details key={question} className="border-b border-line py-4">
          <summary className="cursor-pointer font-medium">{question}</summary>
          <p className="mt-3 max-w-3xl leading-7 text-muted">{answer}</p>
        </details>
      ))}
      <JsonLd
        value={{
          "@type": "FAQPage",
          mainEntity: items.map(([name, text]) => ({
            "@type": "Question",
            name,
            acceptedAnswer: { "@type": "Answer", text },
          })),
        }}
      />
    </section>
  );
}
