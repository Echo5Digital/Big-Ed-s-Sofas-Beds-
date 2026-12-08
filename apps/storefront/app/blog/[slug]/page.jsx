// Reads `params` directly in generateMetadata and the page body — opts out
// of instant navigation, matching app/shop/[...slug]/page.jsx and
// app/search/page.jsx.
export const instant = false;

import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Calendar, Clock, ArrowLeft } from "lucide-react";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";
import { blogPosts } from "@/lib/mock-data/blog";
import { getSiteUrl } from "@/lib/siteUrl";
import { buildOrganizationNode } from "@/lib/structuredData";

export function generateStaticParams() {
  return blogPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = blogPosts.find((p) => p.slug === slug);
  if (!post) {
    return { title: "Article Not Found | Big Ed's Sofas & Beds" };
  }
  return {
    title: post.seoTitle || `${post.title} | Big Ed's Sofas & Beds Blog`,
    description: post.excerpt,
    keywords: post.keywords,
    alternates: { canonical: `/blog/${slug}` },
  };
}

function ArticleJsonLd({ post, siteUrl }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    image: post.image ? `${siteUrl}${post.image}` : undefined,
    datePublished: post.date,
    url: `${siteUrl}/blog/${post.slug}`,
    publisher: buildOrganizationNode(siteUrl),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

function formatDate(dateString) {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function BodyBlock({ block }) {
  switch (block.type) {
    case "heading": {
      const Tag = block.level === 3 ? "h3" : "h2";
      return (
        <Tag
          className={
            block.level === 3
              ? "font-display text-lg font-bold text-brand-charcoal sm:text-xl"
              : "font-display text-xl font-bold text-brand-charcoal sm:text-2xl"
          }
        >
          {block.text}
        </Tag>
      );
    }
    case "list": {
      const ListTag = block.ordered ? "ol" : "ul";
      return (
        <ListTag
          className={`${
            block.ordered ? "list-decimal" : "list-disc"
          } space-y-2 pl-5 text-sm leading-relaxed text-brand-charcoal/80 sm:text-base`}
        >
          {block.items.map((item, itemIndex) => {
            const label = typeof item === "string" ? item : item.label;
            const subItems = typeof item === "string" ? null : item.items;
            return (
              <li key={itemIndex}>
                {label}
                {subItems && (
                  <ul className="mt-2 list-disc space-y-2 pl-5">
                    {subItems.map((subItem, subIndex) => (
                      <li key={subIndex}>{subItem}</li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ListTag>
      );
    }
    case "image":
      return (
        <div className="relative aspect-16/9 w-full overflow-hidden rounded-2xl bg-brand-cream">
          <Image
            src={block.src}
            alt={block.alt || ""}
            fill
            sizes="(max-width: 1024px) 100vw, 768px"
            className="object-cover"
          />
        </div>
      );
    case "table":
      return (
        <div className="flex flex-col gap-2">
          {block.caption && (
            <p className="text-sm font-semibold text-brand-charcoal">{block.caption}</p>
          )}
          <div className="w-full overflow-x-auto rounded-xl border border-brand-charcoal/10">
            <table className="w-full min-w-120 border-collapse text-left text-sm sm:text-base">
              <thead>
                <tr className="bg-brand-cream">
                  {block.headers.map((header, headerIndex) => (
                    <th
                      key={headerIndex}
                      className="border-b border-brand-charcoal/10 px-4 py-3 font-display font-semibold text-brand-charcoal"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIndex) => (
                  <tr key={rowIndex} className="odd:bg-white even:bg-brand-cream/40">
                    {row.map((cell, cellIndex) => (
                      <td
                        key={cellIndex}
                        className="border-b border-brand-charcoal/10 px-4 py-3 text-brand-charcoal/80 last:border-b-0"
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    case "cta":
      return (
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {block.items.map((item, itemIndex) => (
            <Button key={itemIndex} href={item.href} variant={itemIndex === 0 ? "primary" : "outline"}>
              {item.label}
            </Button>
          ))}
        </div>
      );
    case "paragraph":
    default:
      return (
        <p className="whitespace-pre-line text-sm leading-relaxed text-brand-charcoal/80 sm:text-base">
          {block.text}
        </p>
      );
  }
}

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const post = blogPosts.find((p) => p.slug === slug);

  if (!post) {
    notFound();
  }

  return (
    <div className="pb-10">
      <ArticleJsonLd post={post} siteUrl={getSiteUrl()} />
      <Container className="mt-6 max-w-3xl">
        <span className="inline-flex rounded-full bg-brand-gold px-3 py-1 text-xs font-bold text-brand-charcoal">
          {post.category}
        </span>
        <h1 className="mt-3 font-display text-2xl font-bold text-brand-charcoal sm:text-3xl">
          {post.title}
        </h1>
        <div className="mt-2 flex items-center gap-4 text-xs text-brand-charcoal/50">
          <span className="flex items-center gap-1">
            <Calendar className="size-3.5" aria-hidden="true" />
            {formatDate(post.date)}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden="true" />
            {post.readTime}
          </span>
        </div>

        <div className="mt-8 flex flex-col gap-5">
          {post.body.map((block, index) => (
            <BodyBlock key={index} block={block} />
          ))}
        </div>

        <Link
          href="/blog"
          className="mt-10 inline-flex items-center gap-2 text-sm font-semibold text-brand-red-dark hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to All Articles
        </Link>
      </Container>
    </div>
  );
}
