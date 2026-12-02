import { cacheLife, cacheTag } from "next/cache";

import { describeDbError } from "@/lib/db-error";
import { saleCacheLife } from "@/lib/sales";
import { sectionTop } from "@/lib/section-spacing";
import { type CatalogFilters, emptyFilters, listCatalogProducts } from "@/server/services/catalog";

import { ProductCard } from "./product-card";
import { SectionTitleRow } from "./section-heading";

export function ProductRailSkeleton() {
  return (
    <div className={`mx-auto max-w-7xl px-4 ${sectionTop} sm:px-6 lg:px-8`}>
      <div className="h-8 w-56 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
      <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 lg:grid-cols-4 lg:gap-6">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="aspect-[3/4] animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}

// Throws on failure so a database error is never cached as an empty rail.
async function loadRail(
  filters: Partial<CatalogFilters>,
  limit: number,
  excludeSlug?: string,
  fillWith?: Partial<CatalogFilters>,
) {
  "use cache";
  cacheTag("products");

  const { products, saleChangesAt } = await listCatalogProducts(
    emptyFilters({ ...filters, limit: limit + (excludeSlug ? 1 : 0) }),
  );
  // Kept an hour, or only until a sale starts or ends when that is sooner, so prices change on time.
  cacheLife(saleCacheLife(saleChangesAt, new Date()));
  const picked = products.filter(({ slug }) => slug !== excludeSlug).slice(0, limit);
  if (!fillWith || picked.length >= limit) return picked;

  // Too few matches (a small category, for example): top the row up from `fillWith`, skipping repeats.
  const seen = new Set([excludeSlug, ...picked.map(({ slug }) => slug)]);
  const { products: more } = await listCatalogProducts(emptyFilters({ ...fillWith, limit: limit + seen.size }));
  return [...picked, ...more.filter(({ slug }) => !seen.has(slug))].slice(0, limit);
}

/**
 * A titled block of products: two across on phones (like a shop app, rows one under the other),
 * four across on desktop.
 * Renders nothing when no product matches, so empty collections stay hidden.
 */
export async function ProductRail({
  id,
  title,
  subtitle,
  href,
  filters,
  limit = 8,
  excludeSlug,
  fillWith,
}: {
  id?: string;
  title: string;
  subtitle?: string;
  href: string;
  filters: Partial<CatalogFilters>;
  limit?: number;
  excludeSlug?: string;
  /** Used to fill the row when `filters` finds fewer than `limit` products. */
  fillWith?: Partial<CatalogFilters>;
}) {
  let products: Awaited<ReturnType<typeof loadRail>> = [];
  try {
    products = await loadRail(filters, limit, excludeSlug, fillWith);
  } catch (error) {
    console.error(`Could not load the "${title}" rail: ${describeDbError(error)}`);
  }
  if (products.length === 0) return null;

  return (
    <section id={id} className="scroll-mt-32">
      <div className={`mx-auto max-w-7xl px-4 ${sectionTop} sm:px-6 lg:px-8`}>
        <SectionTitleRow title={title} subtitle={subtitle} href={href} />
      </div>
      {/* A phone shows the first four (two rows of two); "View all" opens the rest. */}
      <ul className="mx-auto mt-5 grid max-w-7xl grid-cols-2 gap-x-3 gap-y-7 px-4 sm:gap-x-5 sm:px-6 lg:grid-cols-4 lg:gap-6 lg:px-8 max-lg:[&>li:nth-child(n+5)]:hidden">
        {products.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  );
}
