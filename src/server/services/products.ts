import { and, asc, desc, eq, sql } from "drizzle-orm";

import { compareSizes } from "@/lib/catalog-taxonomy";
import { bestSalePrice, liveSales, nextSaleChange, saleEnd, saleLabel } from "@/lib/sales";
import { db, withDbRetry } from "@/server/db";
import { categories, productImages, products, productVariants, reviews } from "@/server/db/schema";

import { getSales, salePriceSql } from "./sales";

export type ProductSummary = Awaited<ReturnType<typeof getFeaturedProducts>>[number];

export async function getFeaturedProducts(limit = 8) {
  const sales = liveSales(await getSales(), new Date());
  return withDbRetry(async () =>
    db
      .select({
        id: products.id,
        title: products.title,
        slug: products.slug,
        color: products.color,
        material: products.material,
        category: categories.name,
        priceFromPaise: sql<number>`min(${salePriceSql(productVariants.pricePaise, productVariants.productId, sales)})`.mapWith(Number),
        primaryImageId: productImages.publicId,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .innerJoin(productVariants, eq(productVariants.productId, products.id))
      .leftJoin(
        productImages,
        and(eq(productImages.productId, products.id), eq(productImages.isPrimary, true)),
      )
      .where(and(eq(products.status, "active"), eq(products.isFeatured, true)))
      .groupBy(
        products.id,
        products.title,
        products.slug,
        products.color,
        products.material,
        categories.name,
        productImages.publicId,
        products.createdAt,
      )
      .orderBy(desc(products.createdAt))
      .limit(limit),
  );
}

export async function getActiveProductSlugs() {
  return withDbRetry(async () =>
    db.select({ slug: products.slug }).from(products).where(eq(products.status, "active")),
  );
}

export async function getProductBySlug(slug: string) {
  return withDbRetry(async () => {
    const [product] = await db
      .select({
        id: products.id,
        title: products.title,
        slug: products.slug,
        description: products.description,
        material: products.material,
        category: categories.name,
        categorySlug: categories.slug,
        rooms: products.rooms,
        pileHeight: products.pileHeight,
        backing: products.backing,
        isReadyToDispatch: products.isReadyToDispatch,
        isBestseller: products.isBestseller,
        // Average and number of the approved reviews, for the stars under the title (same query, no extra trip).
        rating: sql<number>`(select coalesce(avg(r.rating), 0)::float from ${reviews} r
          where r.product_id = ${products.id} and r.status = 'approved')`.mapWith(Number),
        reviewCount: sql<number>`(select count(*)::int from ${reviews} r
          where r.product_id = ${products.id} and r.status = 'approved')`.mapWith(Number),
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .where(and(eq(products.slug, slug), eq(products.status, "active")));
    if (!product) return null;

    const now = new Date();
    const [variants, images, allSales] = await Promise.all([
      db
        .select({
          id: productVariants.id,
          size: productVariants.size,
          color: productVariants.color,
          pricePaise: productVariants.pricePaise,
          mrpPaise: productVariants.mrpPaise,
          stock: productVariants.stock,
        })
        .from(productVariants)
        .where(eq(productVariants.productId, product.id))
        .orderBy(asc(productVariants.pricePaise)),
      db
        .select({ id: productImages.id, publicId: productImages.publicId, alt: productImages.alt })
        .from(productImages)
        .where(eq(productImages.productId, product.id))
        .orderBy(desc(productImages.isPrimary), asc(productImages.id)),
      getSales(),
    ]);

    // Each size at its sale price (the same sum the cart and the order use), and the sale shown on the page.
    const sales = liveSales(allSales, now);
    const priced = variants.map((variant) => ({ ...variant, pricePaise: bestSalePrice(variant.pricePaise, product.id, sales).pricePaise }));
    const cheapest = [...variants].sort((a, b) => a.pricePaise - b.pricePaise)[0];
    const onSale = cheapest ? bestSalePrice(cheapest.pricePaise, product.id, sales).sale : null;
    const sale = onSale ? { label: saleLabel(onSale), endsAt: saleEnd(onSale).toISOString(), terms: onSale.terms } : null;

    return {
      ...product,
      variants: priced.sort((a, b) => compareSizes(a.size, b.size) || a.pricePaise - b.pricePaise),
      images,
      sale,
      /** When a sale next starts or ends, so the cached page can refresh its prices then. */
      saleChangesAt: nextSaleChange(allSales, now)?.toISOString() ?? null,
    };
  });
}

export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProductBySlug>>>;
