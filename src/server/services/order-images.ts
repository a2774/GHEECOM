import { and, eq, inArray } from "drizzle-orm";

import { db, withDbRetry } from "@/server/db";
import { productImages, productVariants } from "@/server/db/schema";

/**
 * The main photo of the product behind each ordered size (variant): variant id to the photo's public id,
 * or null when the product has no photo (or was deleted). An order item only remembers its variant, so the
 * photo is found through it. This works for every order, old ones included.
 */
export async function mainImagesForVariants(variantIds: (number | null)[]): Promise<Map<number, string | null>> {
  const ids = [...new Set(variantIds.filter((id): id is number => id !== null))];
  if (ids.length === 0) return new Map();

  const rows = await withDbRetry(async () =>
    db
      .select({ variantId: productVariants.id, publicId: productImages.publicId })
      .from(productVariants)
      .leftJoin(
        productImages,
        and(eq(productImages.productId, productVariants.productId), eq(productImages.isPrimary, true)),
      )
      .where(inArray(productVariants.id, ids)),
  );
  return new Map(rows.map((row) => [row.variantId, row.publicId]));
}

/** Adds `imageId` (the main photo's public id, or null) to each ordered item. */
export async function withItemImages<T extends { variantId: number | null }>(
  items: T[],
): Promise<(T & { imageId: string | null })[]> {
  const images = await mainImagesForVariants(items.map((item) => item.variantId));
  return items.map((item) => ({ ...item, imageId: (item.variantId !== null && images.get(item.variantId)) || null }));
}
