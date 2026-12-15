import Link from "next/link";
import { ArticleData } from "../seo";
export function Tutorial({
  title,
  description,
  path,
  children,
}: {
  title: string;
  description: string;
  path: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-14">
      <ArticleData title={title} description={description} path={path} />
      <Link className="text-sm font-medium text-accent" href="/guides">
        ← Guides
      </Link>
      <h1 className="tools-title">{title}</h1>
      <p className="mb-9 text-lg leading-8 text-muted">{description}</p>
      <article className="space-y-5 leading-7 [&_h2]:mt-9 [&_h2]:text-2xl [&_h2]:font-semibold [&_a]:font-medium [&_a]:text-accent [&_a]:underline [&_blockquote]:rounded-xl [&_blockquote]:bg-sand [&_blockquote]:p-5">
        {children}
      </article>
    </main>
  );
}
