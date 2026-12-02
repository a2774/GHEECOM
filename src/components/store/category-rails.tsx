import { cacheLife, cacheTag } from "next/cache";

import { describeDbError } from "@/lib/db-error";
import { listTopCategories } from "@/server/services/catalog";

import { ProductRail } from "./product-rail";

async function loadTopCategories(count: number) {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  return listTopCategories(count);
}

// One row for every category that has live products (the cap only guards against a huge list),
// each showing its four best selling products. "View all" on the row opens the whole category.
export async function CategoryRails({ count = 20 }: { count?: number }) {
  let top: Awaited<ReturnType<typeof listTopCategories>> = [];
  try {
    top = await loadTopCategories(count);
  } catch (error) {
    console.error(`Could not load category rails: ${describeDbError(error)}`);
  }

  // A row with one or two carpets looks unfinished, so only categories that fill a row of four get one.
  // Every category is still on the page above, in "Explore the collections".
  return top
    .filter(({ total }) => total >= 4)
    .map(({ name, slug }) => (
      <ProductRail
        key={slug}
        title={name}
        subtitle={`Best selling ${name.toLowerCase()} carpets`}
        href={`/products?category=${slug}`}
        filters={{ category: slug, sort: "bestselling" }}
        limit={4}
      />
    ));
}
