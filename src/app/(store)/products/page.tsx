import { ChevronDown, ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";

import { BackButton } from "@/components/store/back-button";
import { CatalogSkeleton } from "@/components/store/catalog-skeleton";
import { ClearFiltersLink } from "@/components/store/clear-filters-link";
import { FilterFields, FilterForm } from "@/components/store/filter-form";
import { FilterPanel } from "@/components/store/filter-panel";
import { PriceRange } from "@/components/store/price-range";
import { ProductCard } from "@/components/store/product-card";
import { ProductListing } from "@/components/store/product-listing";
import { ReadMore } from "@/components/store/read-more";
import { COLLECTION_PAGES, CRAFT_INTROS, ROOM_PAGES, ROOMS, type RoomSlug, roomSlugs } from "@/lib/catalog-taxonomy";
import { poppinsClass } from "@/lib/fonts/poppins";
import {
  catalogPageSize,
  type CatalogFilters,
  type CatalogSort,
  catalogSorts,
  getCatalogOptions,
  listCatalogProducts,
} from "@/server/services/catalog";

export const metadata: Metadata = {
  title: "All products | Ganga Handmade Export",
  description: "Browse handmade carpets, rugs, doormats and home decor.",
  alternates: { canonical: "/products" },
};

type SearchParams = Record<string, string | string[] | undefined>;

const selectClass =
  "h-10 w-full rounded-lg border border-[#ddd] bg-white px-3 text-sm text-[#111] outline-none focus-visible:border-[#111]";
const pageButtonClass =
  "flex h-10 items-center gap-1 rounded-lg border border-[#ddd] bg-white px-4 text-sm font-medium text-[#111] transition-colors hover:border-[#111]";

function text(params: SearchParams, key: string) {
  const value = params[key];
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

function rupeesToPaise(value: string) {
  const rupees = Number(value);
  return value && Number.isFinite(rupees) && rupees >= 0 ? Math.round(rupees * 100) : undefined;
}

function parseFilters(params: SearchParams): CatalogFilters {
  const sort = text(params, "sort");
  const page = Number.parseInt(text(params, "page"), 10);
  return {
    q: text(params, "q"),
    category: text(params, "category"),
    material: text(params, "material"),
    color: text(params, "color"),
    size: text(params, "size"),
    minPaise: rupeesToPaise(text(params, "min")),
    maxPaise: rupeesToPaise(text(params, "max")),
    inStock: text(params, "inStock") === "on",
    outOfStock: text(params, "outOfStock") === "on",
    room: roomSlugs.includes(text(params, "room")) ? text(params, "room") : "",
    readyToDispatch: text(params, "ready") === "on",
    onSale: text(params, "sale") === "on",
    bestsellersOnly: text(params, "bestseller") === "on",
    sort: sort in catalogSorts ? (sort as CatalogSort) : "featured",
    page: page > 0 ? page : 1,
  };
}

function pageHref(params: SearchParams, page: number) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value && key !== "page") query.set(key, value);
  }
  query.set("page", String(page));
  return `/products?${query}`;
}

/** A filter group with a title and an arrow, which opens and closes without any script. */
function FilterSection({ title, open = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group border-b border-[#eee] py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[0.8rem] font-semibold tracking-wide text-[#111] uppercase [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown aria-hidden="true" className="size-4 text-[#777] transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3.5 space-y-3">{children}</div>
    </details>
  );
}

function CheckRow({ name, label, checked, count }: { name: string; label: string; checked: boolean; count?: number }) {
  return (
    <label className="relative flex cursor-pointer items-center justify-between gap-3 text-sm text-[#333] after:absolute after:inset-x-0 after:-inset-y-2 after:content-['']">
      <span className="flex items-center gap-2.5">
        <input type="checkbox" name={name} defaultChecked={checked} className="size-4 accent-[#111]" />
        {label}
      </span>
      {count !== undefined && <span className="text-xs text-[#999] tabular-nums">({count})</span>}
    </label>
  );
}

function OptionSelect({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
}) {
  return (
    <select name={name} aria-label={label} defaultValue={value} className={selectClass}>
      <option value="">All</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

// Listings are the same for every shopper, so they are cached and refreshed when products change.
async function loadProducts(filters: CatalogFilters) {
  "use cache";
  cacheTag("products");
  cacheLife("minutes");
  return listCatalogProducts(filters);
}

async function loadOptions() {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  return getCatalogOptions();
}

async function Catalog({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const filters = parseFilters(params);
  const [{ products, total, inStockCount, outOfStockCount }, options] = await Promise.all([
    loadProducts(filters),
    loadOptions(),
  ]);

  const parents = options.categories.filter(({ parentId }) => parentId === null);
  const categoryOptions = parents.flatMap((parent) => [
    { value: parent.slug, label: parent.name },
    ...options.categories
      .filter(({ parentId }) => parentId === parent.id)
      .map(({ slug, name }) => ({ value: slug, label: `- ${name}` })),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / catalogPageSize));
  // Opened from a room or collection card with nothing in it yet, rather than a search that found nothing.
  const onlyHas = (allowed: string) =>
    Object.entries(params).every(([key, value]) => key === allowed || key === "sort" || key === "page" || !value);
  const roomOnly = Boolean(filters.room) && onlyHas("room");
  const categoryOnly = Boolean(filters.category) && onlyHas("category");

  const categoryName = options.categories.find(({ slug }) => slug === filters.category)?.name;
  // A collection card can point at a category the shop does not have yet, such as "dari".
  const unknownCategory =
    filters.category && !categoryName
      ? filters.category.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
      : "";

  // Every link of the Shop menu opens a page with its own title and line: a room, a craft, a
  // collection (ready to dispatch, on sale, bestsellers, new arrivals) or all products.
  const roomPage = filters.room ? ROOM_PAGES[filters.room as RoomSlug] : undefined;
  const collection = filters.readyToDispatch
    ? COLLECTION_PAGES.ready
    : filters.onSale
      ? COLLECTION_PAGES.sale
      : filters.bestsellersOnly
        ? COLLECTION_PAGES.bestsellers
        : undefined;
  const collectionOnly = Boolean(collection) && (onlyHas("ready") || onlyHas("sale") || onlyHas("bestseller"));
  // Nothing chosen but the order (and the page number).
  const plain = onlyHas("page");
  const craftName = categoryName || unknownCategory;
  const heading: { title: string; intro: string } = roomPage ??
    (craftName ? { title: `${craftName} carpets`, intro: CRAFT_INTROS[filters.category] ?? "" } : undefined) ??
    collection ??
    (filters.color ? { title: `${filters.color} carpets`, intro: "" } : undefined) ??
    (plain && filters.sort === "newest"
      ? COLLECTION_PAGES.newArrivals
      : plain
        ? COLLECTION_PAGES.all
        : { title: COLLECTION_PAGES.all.title, intro: "" });
  const { title, intro } = heading;

  // The top of the price slider, rounded up to a whole hundred rupees.
  const priceBound = Math.ceil(options.maxPricePaise / 10_000) * 100;
  // The count is beside the title, so the bar above the products says which ones this page shows.
  const shownFrom = total === 0 ? 0 : (filters.page - 1) * catalogPageSize + 1;
  const shownTo = Math.min(filters.page * catalogPageSize, total);
  const summary = `${total === 0 ? "No results" : `Showing ${shownFrom}–${shownTo} of ${total}`}${
    filters.q ? ` for “${filters.q}”` : ""
  }`;
  // The filter boxes start from the address once, so a new address needs fresh boxes.
  const fieldsKey = JSON.stringify(params);
  // How many filters are on, for the phone's Filters button. The search text is not a filter.
  const activeCount = [
    filters.category,
    filters.room,
    filters.material,
    filters.color,
    filters.size,
    filters.minPaise !== undefined,
    filters.maxPaise !== undefined,
    filters.inStock,
    filters.outOfStock,
    filters.readyToDispatch,
    filters.onSale,
    filters.bestsellersOnly,
  ].filter(Boolean).length;

  return (
    <>
      {/* Back and the breadcrumb share one line, so the products start higher on a phone. */}
      <div className="flex items-center gap-3">
        <BackButton fallbackHref="/" className="h-9 shrink-0 px-3 text-sm" />
        <nav aria-label="Breadcrumb" className="min-w-0">
          <ol className="flex min-w-0 items-center gap-1.5 text-sm text-[#555]">
            <li className="shrink-0">
              <Link href="/" className="hover:underline">
                Home
              </Link>
            </li>
            <li aria-hidden="true" className="shrink-0">
              <ChevronRight className="size-4 text-[#999]" />
            </li>
            <li aria-current="page" className="min-w-0 truncate text-[#111]">
              {title}
            </li>
          </ol>
        </nav>
      </div>
      <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-2xl leading-tight font-medium text-[#111] sm:text-[1.75rem]">{title}</h1>
        <span className="text-sm text-[#777]">
          {total} {total === 1 ? "item" : "items"}
        </span>
      </div>
      {intro && <ReadMore>{intro}</ReadMore>}

      <FilterForm>
        <div className="mt-6 grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
          <FilterPanel clear={<ClearFiltersLink />} activeCount={activeCount} resultCount={total}>
            <FilterFields key={fieldsKey}>
              <input type="hidden" name="q" value={filters.q} />
              <FilterSection title="Availability" open>
                <CheckRow name="inStock" label="In stock" checked={filters.inStock} count={inStockCount} />
                <CheckRow name="outOfStock" label="Out of stock" checked={Boolean(filters.outOfStock)} count={outOfStockCount} />
              </FilterSection>
              {priceBound > 0 && (
                <FilterSection title="Price" open>
                  <PriceRange
                    bound={priceBound}
                    min={filters.minPaise === undefined ? undefined : filters.minPaise / 100}
                    max={filters.maxPaise === undefined ? undefined : filters.maxPaise / 100}
                  />
                </FilterSection>
              )}
              <FilterSection title="Category" open={Boolean(filters.category)}>
                <OptionSelect name="category" label="Category" value={filters.category} options={categoryOptions} />
              </FilterSection>
              <FilterSection title="Room" open={Boolean(filters.room)}>
                <OptionSelect
                  name="room"
                  label="Room"
                  value={filters.room ?? ""}
                  options={ROOMS.map(({ slug, name }) => ({ value: slug, label: name }))}
                />
              </FilterSection>
              <FilterSection title="Material" open={Boolean(filters.material)}>
                <OptionSelect
                  name="material"
                  label="Material"
                  value={filters.material}
                  options={options.materials.map((value) => ({ value, label: value }))}
                />
              </FilterSection>
              <FilterSection title="Colour" open={Boolean(filters.color)}>
                <OptionSelect
                  name="color"
                  label="Colour"
                  value={filters.color}
                  options={options.colors.map((value) => ({ value, label: value }))}
                />
              </FilterSection>
              <FilterSection title="Size" open={Boolean(filters.size)}>
                <OptionSelect
                  name="size"
                  label="Size"
                  value={filters.size}
                  options={options.sizes.map((value) => ({ value, label: value }))}
                />
              </FilterSection>
              <FilterSection title="More" open={Boolean(filters.readyToDispatch || filters.onSale || filters.bestsellersOnly)}>
                <CheckRow name="ready" label="Ready to dispatch" checked={Boolean(filters.readyToDispatch)} />
                <CheckRow name="sale" label="On sale" checked={Boolean(filters.onSale)} />
                <CheckRow name="bestseller" label="Bestsellers" checked={Boolean(filters.bestsellersOnly)} />
              </FilterSection>
              {/* Filters apply by themselves; this keeps the Enter key working. */}
              <button type="submit" className="sr-only">
                Apply filters
              </button>
            </FilterFields>
          </FilterPanel>

          <div>
            <ProductListing
              summary={summary}
              sort={
                <FilterFields key={fieldsKey}>
                  <span className="relative inline-flex items-center">
                    <select
                      name="sort"
                      aria-label="Sort by"
                      defaultValue={filters.sort}
                      data-default="featured"
                      className="h-9 cursor-pointer appearance-none rounded-lg border border-[#ddd] bg-white pr-8 pl-3 text-sm font-medium text-[#111] outline-none focus-visible:border-[#111]"
                    >
                      {Object.entries(catalogSorts).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 size-4 text-[#777]" />
                  </span>
                </FilterFields>
              }
              empty={
                products.length === 0 ? (
                  <div className="mt-6 flex flex-col items-center rounded-xl border border-[#eee] bg-[#faf9f7] px-6 py-14 text-center">
                    <SearchX aria-hidden="true" className="size-10 text-[#bbb]" strokeWidth={1.5} />
                    <p className="mt-4 text-lg font-semibold text-[#111]">
                      {roomOnly
                        ? "We are adding carpets for this room soon."
                        : categoryOnly || collectionOnly
                          ? "We are adding carpets to this collection soon."
                          : "No products match these filters."}
                    </p>
                    <p className="mt-1 text-sm text-[#666]">Try removing a filter, or browse all our carpets.</p>
                    <Link
                      href="/products"
                      className="mt-6 flex h-11 items-center rounded-lg bg-[#111] px-6 text-sm font-semibold tracking-wide text-white uppercase transition-colors hover:bg-[#333]"
                    >
                      View all products
                    </Link>
                  </div>
                ) : undefined
              }
            >
              {/* The first two cards are on screen when the page opens (two columns on a phone), so their photos load at once. */}
              {products.map((product, index) => (
                <ProductCard key={product.id} product={product} headingAs="h2" priority={index < 2} />
              ))}
            </ProductListing>
            {pageCount > 1 && (
              <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-4">
                {filters.page > 1 ? (
                  <Link href={pageHref(params, filters.page - 1)} className={pageButtonClass}>
                    <ChevronLeft aria-hidden="true" className="size-4" />
                    Previous
                  </Link>
                ) : (
                  <span aria-hidden="true" className={`${pageButtonClass} pointer-events-none opacity-40`}>
                    <ChevronLeft className="size-4" />
                    Previous
                  </span>
                )}
                <span className="text-sm text-[#666]">
                  Page {filters.page} of {pageCount}
                </span>
                {filters.page < pageCount ? (
                  <Link href={pageHref(params, filters.page + 1)} className={pageButtonClass}>
                    Next
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </Link>
                ) : (
                  <span aria-hidden="true" className={`${pageButtonClass} pointer-events-none opacity-40`}>
                    Next
                    <ChevronRight className="size-4" />
                  </span>
                )}
              </nav>
            )}
          </div>
        </div>
      </FilterForm>
    </>
  );
}

export default function ProductsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <main className={`bg-white ${poppinsClass}`}>
      <div className="mx-auto w-full max-w-7xl px-4 pt-[7.5rem] pb-16 sm:px-6 lg:px-8 lg:pt-32">
        <Suspense fallback={<CatalogSkeleton />}>
          <Catalog searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
