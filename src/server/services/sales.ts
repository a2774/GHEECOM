import { and, type AnyColumn, asc, eq, min, type SQL, sql } from "drizzle-orm";
import { z } from "zod";

import { liveSales, type Sale } from "@/lib/sales";
import { db, withDbRetry } from "@/server/db";
import { productImages, products, productVariants, storeSettings } from "@/server/db/schema";

// Sales live in the store settings table under one key, as a list, so they need no table of their own.
const salesKey = "sales";

const saleSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().min(1).max(40),
  type: z.enum(["percent", "fixed"]),
  value: z.number().int().positive(),
  startsAt: z.string(),
  endsAt: z.string(),
  terms: z.string().max(1000),
  scope: z.enum(["all", "selected"]),
  productIds: z.array(z.number().int().positive()).max(5000),
  createdAt: z.string(),
  stoppedAt: z.string().nullable(),
});

/** Every sale, newest first. A broken entry is skipped rather than breaking the store. */
export async function getSales(): Promise<Sale[]> {
  const [row] = await withDbRetry(async () =>
    db.select({ value: storeSettings.value }).from(storeSettings).where(eq(storeSettings.key, salesKey)),
  );
  if (!row?.value) return [];
  try {
    const list = JSON.parse(row.value);
    if (!Array.isArray(list)) return [];
    return list
      .map((entry) => saleSchema.safeParse(entry))
      .filter((parsed) => parsed.success)
      .map((parsed) => parsed.data)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function saveSales(sales: Sale[]) {
  const value = JSON.stringify(sales);
  await withDbRetry(async () =>
    db
      .insert(storeSettings)
      .values({ key: salesKey, value })
      .onConflictDoUpdate({ target: storeSettings.key, set: { value, updatedAt: new Date() } }),
  );
}

/** Live products with their main photo and lowest price, for choosing which ones a sale covers. */
export async function listSaleProducts() {
  return withDbRetry(async () =>
    db
      .select({
        id: products.id,
        title: products.title,
        imageId: productImages.publicId,
        pricePaise: min(productVariants.pricePaise),
      })
      .from(products)
      .innerJoin(productVariants, eq(productVariants.productId, products.id))
      .leftJoin(productImages, and(eq(productImages.productId, products.id), eq(productImages.isPrimary, true)))
      .where(eq(products.status, "active"))
      .groupBy(products.id, products.title, productImages.publicId)
      .orderBy(asc(products.title)),
  );
}

/** The sales running at `now`. */
export async function getLiveSales(now: Date) {
  return liveSales(await getSales(), now);
}

/**
 * A SQL expression for a variant's price after the live sales: the lowest of the price and each
 * sale's discounted price for the products it covers. Matches `bestSalePrice` in lib/sales.ts.
 * Every number in it comes from checked sale settings and goes in as a query parameter.
 */
export function salePriceSql(price: AnyColumn | SQL, productId: AnyColumn | SQL, sales: Sale[]): SQL<number> {
  if (sales.length === 0) return sql<number>`${price}`;
  const options = sales.map((sale) => {
    const lowered =
      sale.type === "percent"
        ? sql`round(${price} * ${100 - sale.value}::numeric / 100)::int`
        : sql`greatest(${price} - ${sale.value}::int, 100)`;
    // One parameter per product id: drizzle turns a JS array into a list, not a Postgres array.
    const applies =
      sale.scope === "all"
        ? sql`true`
        : sale.productIds.length === 0
          ? sql`false`
          : sql`${productId} in (${sql.join(
              sale.productIds.map((id) => sql`${id}::int`),
              sql`, `,
            )})`;
    return sql`case when ${applies} then ${lowered} else ${price} end`;
  });
  return sql<number>`least(${price}, ${sql.join(options, sql`, `)})`;
}
