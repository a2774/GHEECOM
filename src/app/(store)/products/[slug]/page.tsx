import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BackButton } from "@/components/store/back-button";
import { type PurchaseInfo, ProductExperience } from "@/components/store/product-experience";
import { ProductFaq } from "@/components/store/product-faq";
import { photoUrl } from "@/components/store/product-photo";
import { ProductRail, ProductRailSkeleton } from "@/components/store/product-rail";
import { ProductSkeleton } from "@/components/store/product-skeleton";
import { ProductTabs } from "@/components/store/product-tabs";
import { ProductReviews } from "@/components/store/product-reviews";
import { describeDbError } from "@/lib/db-error";
import { poppinsClass } from "@/lib/fonts/poppins";
import { siteName, siteUrl } from "@/lib/site";
import { couponOffers, getLiveCoupons } from "@/server/services/coupons";
import { saleCacheLife } from "@/lib/sales";
import { offerHeadlines } from "@/server/services/pricing";
import { getActiveProductSlugs, getProductBySlug } from "@/server/services/products";
import { getStoreSettings } from "@/server/services/settings";

type ProductPageProps = { params: Promise<{ slug: string }> };

async function loadCachedProduct(slug: string) {
  "use cache";
  cacheTag("products");
  const product = await getProductBySlug(slug);
  // Kept an hour, or only until a sale starts or ends when that is sooner, so the price changes on time.
  cacheLife(saleCacheLife(product?.saleChangesAt ?? null, new Date()));
  return product;
}

// Errors are caught outside the cache, so a database hiccup is not
// remembered as "product not found" for the next hour.
async function loadProduct(slug: string) {
  try {
    return await loadCachedProduct(slug);
  } catch (error) {
    console.error(`Could not load product "${slug}": ${describeDbError(error)}`);
    return null;
  }
}

async function loadPurchaseInfo(): Promise<PurchaseInfo> {
  "use cache";
  cacheTag("storefront");
  cacheLife("hours");

  const [settings, liveCoupons] = await Promise.all([getStoreSettings(), getLiveCoupons()]);
  return {
    offers: [...couponOffers(liveCoupons), ...offerHeadlines(settings.offers)],
    prepaidPercent: settings.offers.prepaidPercent,
    readyDispatchDays: settings.readyDispatchDays,
    madeToOrderDays: settings.madeToOrderDays,
    transitDays: settings.transitDays,
    codEnabled: settings.codEnabled,
    shippingPaise: settings.shippingPaise,
    tabs: settings.productTabs,
    brandName: settings.brandName || siteName,
  };
}

export async function generateStaticParams() {
  try {
    const slugs = await getActiveProductSlugs();
    if (slugs.length > 0) return slugs;
  } catch {
    // Fallback when database is unreachable during CI / static analysis
  }
  // Next.js 16 Cache Components requires at least one param for build-time validation
  return [{ slug: "varuna" }];
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product) return { title: siteName };

  const title = `${product.title} | ${siteName}`;
  // The cover photo, so a link shared on WhatsApp or Facebook shows the carpet.
  const cover = product.images[0];
  return {
    title,
    description: product.description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title,
      description: product.description,
      url: `/products/${product.slug}`,
      type: "website",
      ...(cover ? { images: [{ url: photoUrl(cover.publicId, 1200), alt: cover.alt || product.title }] } : {}),
    },
  };
}

async function Product({ params }: ProductPageProps) {
  const { slug } = await params;
  const [product, purchase] = await Promise.all([loadProduct(slug), loadPurchaseInfo()]);
  if (!product) notFound();

  const prices = product.variants.map(({ pricePaise }) => pricePaise / 100);
  const inStock = product.variants.some(({ stock }) => stock > 0);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description,
    material: product.material,
    category: product.category,
    brand: { "@type": "Brand", name: purchase.brandName },
    url: `${siteUrl}/products/${product.slug}`,
    image: product.images.map(({ publicId }) => photoUrl(publicId, 1600)),
    ...(product.reviewCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(product.rating.toFixed(1)),
            reviewCount: product.reviewCount,
          },
        }
      : {}),
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "INR",
      lowPrice: Math.min(...prices),
      highPrice: Math.max(...prices),
      offerCount: product.variants.length,
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      {/* Back and the breadcrumb share one line, so the photos start higher on a phone. */}
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 pt-[7.5rem] pb-4 sm:px-6 lg:px-8 lg:pt-32">
        <BackButton fallbackHref="/products" className="h-9 shrink-0 px-3 text-sm" />
        <nav aria-label="Breadcrumb" className="min-w-0">
          <ol className="flex min-w-0 items-center gap-x-1.5 text-sm text-[#555]">
            <li className="shrink-0">
              <Link href="/" className="hover:underline">
                Home
              </Link>
            </li>
            <li aria-hidden="true" className="shrink-0">
              <ChevronRight className="size-4 text-muted-foreground" />
            </li>
            <li className="min-w-0 truncate">
              <Link href={`/products?category=${product.categorySlug}`} className="hover:underline">
                {product.category}
              </Link>
            </li>
            {/* The name is the big heading just below, so a phone leaves it out of the breadcrumb. */}
            <li aria-hidden="true" className="shrink-0 max-sm:hidden">
              <ChevronRight className="size-4 text-muted-foreground" />
            </li>
            <li aria-current="page" className="min-w-0 truncate text-muted-foreground max-sm:hidden">
              {product.title}
            </li>
          </ol>
        </nav>
      </div>
      <ProductExperience product={product} purchase={purchase} />
      {/* Reviews and the row of other carpets load on their own, so the buy box never waits for them. */}
      <ProductTabs
        product={product}
        purchase={purchase}
        reviews={
          <Suspense fallback={<div className="h-48 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />}>
            <ProductReviews productId={product.id} />
          </Suspense>
        }
      />
      <Suspense fallback={<ProductRailSkeleton />}>
        <ProductRail
          title="You may also like."
          href={`/products?category=${product.categorySlug}`}
          filters={{ category: product.categorySlug, sort: "bestselling" }}
          fillWith={{ sort: "bestselling" }}
          limit={4}
          excludeSlug={product.slug}
        />
      </Suspense>
      <ProductFaq purchase={purchase} brandName={purchase.brandName} />
    </>
  );
}

export default function ProductPage({ params }: ProductPageProps) {
  return (
    <main className={`bg-white text-[#555] ${poppinsClass}`}>
      <Suspense fallback={<ProductSkeleton />}>
        <Product params={params} />
      </Suspense>
    </main>
  );
}
