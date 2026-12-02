import { and, asc, count, desc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm";

import { cacheLife, cacheTag } from "next/cache";

import { type DashboardRange, dashboardWindow, type PeriodFigure } from "@/lib/dashboard-range";
import { db, withDbRetry } from "@/server/db";
import {
  adminUsers,
  auditLogs,
  banners,
  categories,
  coupons,
  enquiries,
  newsletterSubscribers,
  orderItems,
  orders,
  orderStatus,
  payments,
  productImages,
  products,
  productVariants,
  returnRequests,
  reviews,
  users,
} from "@/server/db/schema";

import { adminDataTag } from "./admin-cache";
import { mainImagesForVariants, withItemImages } from "./order-images";
import { getStoreSettings } from "./settings";

export const lowStockThreshold = 3;

export type OrderStatus = (typeof orderStatus.enumValues)[number];

/** The date buttons on the Orders page. "custom" uses the from and to dates. */
export type OrderRange = "all" | "24h" | "7d" | "30d" | "90d" | "365d" | "custom";
export const orderRanges: readonly OrderRange[] = ["all", "24h", "7d", "30d", "90d", "365d", "custom"];
const rangeHours = { "24h": 24, "7d": 168, "30d": 720, "90d": 2160, "365d": 8760 } as const;

/** The statuses of an order that has not been shipped yet: it still needs the owner. */
export const ordersToProcessStatuses = ["pending", "confirmed", "processing", "packed"] as const;

/** How many orders are not shipped yet (the number on "Orders" in the sidebar). Read fresh from the database. */
export async function countOrdersToProcess(): Promise<number> {
  const [row] = await withDbRetry(async () =>
    db.select({ total: count() }).from(orders).where(inArray(orders.status, [...ordersToProcessStatuses])),
  );
  return row?.total ?? 0;
}

/** The same number for the page load: cached, and cleared by every new order and every change in the panel. */
export async function getOrdersToProcessCount(): Promise<number> {
  "use cache";
  cacheTag(adminDataTag);
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
  return countOrdersToProcess();
}

/** An order with the pieces it contains, so the list can show what was bought without opening it. */
export type OrderRow = typeof orders.$inferSelect & {
  items: { title: string; size: string; color: string; quantity: number; imageId: string | null }[];
};

async function withOrderItems(rows: (typeof orders.$inferSelect)[]): Promise<OrderRow[]> {
  if (rows.length === 0) return [];
  const items = await db
    .select({
      orderId: orderItems.orderId,
      variantId: orderItems.variantId,
      title: orderItems.title,
      size: orderItems.size,
      color: orderItems.color,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(inArray(orderItems.orderId, rows.map((row) => row.id)))
    .orderBy(asc(orderItems.id));

  const images = await mainImagesForVariants(items.map((item) => item.variantId));
  const byOrder = new Map<number, OrderRow["items"]>();
  for (const { orderId, variantId, ...item } of items) {
    const imageId = (variantId !== null && images.get(variantId)) || null;
    byOrder.set(orderId, [...(byOrder.get(orderId) ?? []), { ...item, imageId }]);
  }
  return rows.map((row) => ({ ...row, items: byOrder.get(row.id) ?? [] }));
}

export type { PeriodFigure };

/**
 * Everything the dashboard shows, from the database, for one period (see lib/dashboard-range).
 *
 * "Sales" and "Orders" count every order placed in the period except cancelled and refunded ones,
 * because a cash on delivery order is a real sale before its money arrives. "Paid" is the money
 * already received for orders of the period. Each figure comes with the same figure for the period
 * before, so the page can show the change. The "needs attention" counts are the store as it is now,
 * whatever the period.
 */
export async function getDashboardData(range: DashboardRange = "30d") {
  "use cache";
  cacheTag(adminDataTag);
  // Cleared by every new order and every change in the panel; the browser keeps it 30 seconds.
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });

  const window = dashboardWindow(range, new Date());
  const inCurrent = sql`${orders.createdAt} >= ${window.start}`;
  const inPrevious = sql`${orders.createdAt} >= ${window.previousStart} and ${orders.createdAt} < ${window.previousEnd}`;
  const counted = sql`${orders.status} not in ('cancelled', 'refunded')`;
  const cash = sql`${orders.paymentMethod} ilike '%cash%'`;
  // The pattern is one of three fixed strings from dashboardWindow, never user input.
  const bucket = sql<string>`to_char(${orders.createdAt} at time zone 'Asia/Kolkata', ${sql.raw(`'${window.bucketFormat}'`)})`;
  const asNumber = (expression: ReturnType<typeof sql>) => sql<number>`${expression}`.mapWith(Number);

  return withDbRetry(async () => {
    // The queries do not depend on each other, so they run together.
    const summaryQuery = db
      .select({
        orders: asNumber(sql`count(*) filter (where ${inCurrent} and ${counted})`),
        sales: asNumber(sql`coalesce(sum(${orders.totalPaise}) filter (where ${inCurrent} and ${counted}), 0)`),
        paid: asNumber(sql`coalesce(sum(${orders.totalPaise}) filter (where ${inCurrent} and ${orders.paymentStatus} = 'paid'), 0)`),
        cancelled: asNumber(sql`count(*) filter (where ${inCurrent} and ${orders.status} = 'cancelled')`),
        codOrders: asNumber(sql`count(*) filter (where ${inCurrent} and ${counted} and ${cash})`),
        codSales: asNumber(sql`coalesce(sum(${orders.totalPaise}) filter (where ${inCurrent} and ${counted} and ${cash}), 0)`),
        previousOrders: asNumber(sql`count(*) filter (where ${inPrevious} and ${counted})`),
        previousSales: asNumber(sql`coalesce(sum(${orders.totalPaise}) filter (where ${inPrevious} and ${counted}), 0)`),
        previousPaid: asNumber(
          sql`coalesce(sum(${orders.totalPaise}) filter (where ${inPrevious} and ${orders.paymentStatus} = 'paid'), 0)`,
        ),
      })
      .from(orders)
      .where(gte(orders.createdAt, window.previousStart));

    const seriesQuery = db
      .select({
        bucket,
        orders: asNumber(sql`count(*)`),
        sales: asNumber(sql`coalesce(sum(${orders.totalPaise}), 0)`),
      })
      .from(orders)
      .where(and(inCurrent, counted))
      .groupBy(bucket);

    const customersQuery = db
      .select({
        total: asNumber(sql`count(*)`),
        current: asNumber(sql`count(*) filter (where ${users.createdAt} >= ${window.start})`),
        previous: asNumber(
          sql`count(*) filter (where ${users.createdAt} >= ${window.previousStart} and ${users.createdAt} < ${window.previousEnd})`,
        ),
      })
      .from(users);

    const enquiriesQuery = db
      .select({
        unanswered: asNumber(sql`count(*) filter (where ${enquiries.status} = 'new')`),
        current: asNumber(sql`count(*) filter (where ${enquiries.createdAt} >= ${window.start})`),
        previous: asNumber(
          sql`count(*) filter (where ${enquiries.createdAt} >= ${window.previousStart} and ${enquiries.createdAt} < ${window.previousEnd})`,
        ),
      })
      .from(enquiries);

    const topProductsQuery = db
      .select({
        title: orderItems.title,
        variantId: sql<number | null>`max(${orderItems.variantId})`,
        units: asNumber(sql`sum(${orderItems.quantity})`),
        salesPaise: asNumber(sql`sum(${orderItems.unitPricePaise} * ${orderItems.quantity})`),
      })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(and(inCurrent, counted))
      .groupBy(orderItems.title)
      .orderBy(desc(sql`sum(${orderItems.quantity})`), desc(sql`sum(${orderItems.unitPricePaise} * ${orderItems.quantity})`))
      .limit(5);

    const statusCountsQuery = db.select({ status: orders.status, total: count() }).from(orders).groupBy(orders.status);

    const pendingReviewsQuery = db.select({ total: count() }).from(reviews).where(eq(reviews.status, "pending"));

    const catalogQuery = db
      .select({
        active: asNumber(sql`count(*) filter (where ${products.status} = 'active')`),
        draft: asNumber(sql`count(*) filter (where ${products.status} = 'draft')`),
      })
      .from(products);

    const categoriesQuery = db.select({ total: count() }).from(categories);
    const subscribersQuery = db.select({ total: count() }).from(newsletterSubscribers);

    // Only live products: stock of a draft is not urgent.
    const lowStockWhere = and(lte(productVariants.stock, lowStockThreshold), eq(products.status, "active"));
    const lowStockQuery = db
      .select({
        id: productVariants.id,
        productId: products.id,
        title: products.title,
        size: productVariants.size,
        color: productVariants.color,
        stock: productVariants.stock,
      })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(lowStockWhere)
      .orderBy(asc(productVariants.stock), asc(products.title))
      .limit(6);
    const lowStockCountQuery = db
      .select({ total: count() })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(lowStockWhere);

    const recentOrdersQuery = db.select().from(orders).orderBy(desc(orders.createdAt)).limit(5);
    const recentEnquiriesQuery = db.select().from(enquiries).orderBy(desc(enquiries.createdAt)).limit(4);

    const [
      [summary],
      series,
      [customers],
      [enquiryCounts],
      topProducts,
      statusCounts,
      [pendingReviews],
      [catalog],
      [categoryTotals],
      [subscriberTotals],
      lowStock,
      [lowStockCount],
      recentOrders,
      recentEnquiries,
    ] = await Promise.all([
      summaryQuery,
      seriesQuery,
      customersQuery,
      enquiriesQuery,
      topProductsQuery,
      statusCountsQuery,
      pendingReviewsQuery,
      catalogQuery,
      categoriesQuery,
      subscribersQuery,
      lowStockQuery,
      lowStockCountQuery,
      recentOrdersQuery,
      recentEnquiriesQuery,
    ]);

    const statusTotal = (statuses: readonly string[]) =>
      statusCounts.filter(({ status }) => statuses.includes(status)).reduce((total, row) => total + row.total, 0);
    const byBucket = new Map(series.map((row) => [row.bucket, row]));
    const [topImages, recentOrderRows] = await Promise.all([
      mainImagesForVariants(topProducts.map(({ variantId }) => variantId)),
      withOrderItems(recentOrders),
    ]);

    const sales: PeriodFigure = { current: summary.sales, previous: summary.previousSales };
    const orderCount: PeriodFigure = { current: summary.orders, previous: summary.previousOrders };

    return {
      range,
      compareLabel: window.compareLabel,
      updatedAt: new Date().toISOString(),
      sales,
      orders: orderCount,
      averageOrder: {
        current: orderCount.current ? Math.round(sales.current / orderCount.current) : 0,
        previous: orderCount.previous ? Math.round(sales.previous / orderCount.previous) : 0,
      } satisfies PeriodFigure,
      paid: { current: summary.paid, previous: summary.previousPaid } satisfies PeriodFigure,
      customers: { current: customers.current, previous: customers.previous, total: customers.total },
      enquiries: { current: enquiryCounts.current, previous: enquiryCounts.previous },
      cancelledOrders: summary.cancelled,
      paymentMix: {
        cashOrders: summary.codOrders,
        cashSales: summary.codSales,
        onlineOrders: summary.orders - summary.codOrders,
        onlineSales: summary.sales - summary.codSales,
      },
      // Every point of the period, including those with no orders, so the chart has no gaps.
      series: window.buckets.map(({ key, label, title, upcoming = false }) => ({
        key,
        label,
        title,
        upcoming,
        orders: byBucket.get(key)?.orders ?? 0,
        sales: byBucket.get(key)?.sales ?? 0,
      })),
      attention: {
        toConfirm: statusTotal(["pending"]),
        toShip: statusTotal(["confirmed", "processing", "packed"]),
        returns: statusTotal(["return_requested"]),
        newEnquiries: enquiryCounts.unanswered,
        pendingReviews: pendingReviews.total,
        lowStock: lowStockCount.total,
      },
      catalog: { active: catalog.active, draft: catalog.draft, categories: categoryTotals.total },
      subscribers: subscriberTotals.total,
      topProducts: topProducts.map(({ title, units, salesPaise, variantId }) => ({
        title,
        units,
        salesPaise,
        imageId: (variantId !== null && topImages.get(variantId)) || null,
      })),
      lowStock,
      recentOrders: recentOrderRows,
      recentEnquiries,
    };
  });
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

export async function listAdminProducts() {
  "use cache";
  cacheTag(adminDataTag);
  // Admin pages render from this cache, so links can prefetch them. Any change clears it.
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  return withDbRetry(async () =>
    db
      .select({
        id: products.id,
        title: products.title,
        slug: products.slug,
        status: products.status,
        isFeatured: products.isFeatured,
        isBestseller: products.isBestseller,
        category: categories.name,
        // The cover photo, as a subquery so a product with several images never repeats a row.
        primaryImageId: sql<string | null>`(select ${productImages.publicId} from ${productImages}
          where ${productImages.productId} = ${products.id}
          order by ${productImages.isPrimary} desc, ${productImages.id} limit 1)`,
        stock: sql<number>`coalesce(sum(${productVariants.stock}), 0)::int`,
        variantCount: count(productVariants.id),
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(productVariants, eq(productVariants.productId, products.id))
      .groupBy(
        products.id,
        products.title,
        products.slug,
        products.status,
        products.isFeatured,
        products.isBestseller,
        categories.name,
      )
      .orderBy(desc(products.createdAt)),
  );
}

export async function listCategories() {
  "use cache";
  cacheTag(adminDataTag);
  // Admin pages render from this cache, so links can prefetch them. Any change clears it.
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  return withDbRetry(async () =>
    db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        parentId: categories.parentId,
        productCount: count(products.id),
      })
      .from(categories)
      .leftJoin(products, eq(products.categoryId, categories.id))
      .groupBy(categories.id, categories.name, categories.slug, categories.parentId)
      .orderBy(categories.name),
  );
}

export async function getAdminProduct(id: number) {
  "use cache";
  cacheTag(adminDataTag);
  // Admin pages render from this cache, so links can prefetch them. Any change clears it.
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  return withDbRetry(async () => {
    const [[product], variants, images] = await Promise.all([
      db.select().from(products).where(eq(products.id, id)),
      db.select().from(productVariants).where(eq(productVariants.productId, id)).orderBy(productVariants.id),
      db
        .select()
        .from(productImages)
        .where(eq(productImages.productId, id))
        .orderBy(desc(productImages.isPrimary), productImages.id),
    ]);
    if (!product) return null;
    return { product, variants, images };
  });
}

export async function listOrders(
  search: string,
  status: OrderStatus | undefined,
  range: OrderRange = "all",
  from = "",
  to = "",
) {
  "use cache";
  cacheTag(adminDataTag);
  // Cleared by every new order and every change in the panel. The browser keeps the page for only
  // 30 seconds (the shortest allowed), so a new order shows when the owner next opens the page,
  // not 5 minutes later.
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
  const term = `%${search.trim()}%`;

  // "24h", "7d" ... count back from now in the database; "custom" uses whole days in Indian time.
  const recent = range !== "all" && range !== "custom" ? rangeHours[range] : null;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
  const since = range === "custom" && dateOnly.test(from) ? new Date(`${from}T00:00:00+05:30`) : null;
  const until = range === "custom" && dateOnly.test(to) ? new Date(`${to}T23:59:59.999+05:30`) : null;

  const rows = await withDbRetry(async () =>
    db
      .select()
      .from(orders)
      .where(
        and(
          status ? eq(orders.status, status) : undefined,
          recent ? gte(orders.createdAt, sql`now() - make_interval(hours => ${recent})`) : undefined,
          since ? gte(orders.createdAt, since) : undefined,
          until ? lte(orders.createdAt, until) : undefined,
          search.trim()
            ? or(
                ilike(orders.orderNumber, term),
                ilike(orders.customerName, term),
                ilike(orders.customerEmail, term),
                ilike(orders.customerPhone, term),
              )
            : undefined,
        ),
      )
      .orderBy(desc(orders.createdAt))
      .limit(100),
  );
  return withDbRetry(async () => withOrderItems(rows));
}

export async function getAdminOrder(id: number) {
  "use cache";
  cacheTag(adminDataTag);
  // Like the orders list: cleared by every change, and kept in the browser for 30 seconds only.
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
  return withDbRetry(async () => {
    const [[order], items, [returnRequest], paymentRows] = await Promise.all([
      db.select().from(orders).where(eq(orders.id, id)),
      db.select().from(orderItems).where(eq(orderItems.orderId, id)),
      db.select().from(returnRequests).where(eq(returnRequests.orderId, id)),
      db.select().from(payments).where(eq(payments.orderId, id)),
    ]);
    if (!order) return null;
    return { order, items: await withItemImages(items), returnRequest: returnRequest ?? null, payments: paymentRows };
  });
}

// ---------------------------------------------------------------------------
// The lists on the other admin pages. Like the ones above they come from the cache, so a page opens
// at once and can be loaded before the click. The cache is cleared (tag "admin") by every save in
// the panel and by every customer action that changes what these pages show.
// ---------------------------------------------------------------------------

export async function listCustomers(search: string) {
  "use cache";
  cacheTag(adminDataTag);
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  const term = `%${search.trim().replace(/[\%_]/g, "\$&")}%`;
  return withDbRetry(async () =>
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        phone: users.phone,
        createdAt: users.createdAt,
        orderCount: count(orders.id),
      })
      .from(users)
      .leftJoin(orders, eq(orders.userId, users.id))
      .where(
        search.trim() ? or(ilike(users.name, term), ilike(users.email, term), ilike(users.phone, term)) : undefined,
      )
      .groupBy(users.id, users.name, users.email, users.phone, users.createdAt)
      .orderBy(desc(users.createdAt))
      .limit(100),
  );
}

export async function listInventory() {
  "use cache";
  cacheTag(adminDataTag);
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  return withDbRetry(async () =>
    db
      .select({
        id: productVariants.id,
        title: products.title,
        size: productVariants.size,
        color: productVariants.color,
        sku: productVariants.sku,
        stock: productVariants.stock,
      })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .orderBy(asc(productVariants.stock), asc(products.title)),
  );
}

export async function listPayments() {
  "use cache";
  cacheTag(adminDataTag);
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  return withDbRetry(async () =>
    db
      .select({
        id: payments.id,
        orderId: orders.id,
        orderNumber: orders.orderNumber,
        status: payments.status,
        amountPaise: payments.amountPaise,
        providerPaymentId: payments.providerPaymentId,
        createdAt: payments.createdAt,
      })
      .from(payments)
      .innerJoin(orders, eq(payments.orderId, orders.id))
      .orderBy(desc(payments.createdAt))
      .limit(100),
  );
}

export async function listReturns() {
  "use cache";
  cacheTag(adminDataTag);
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  return withDbRetry(async () =>
    db
      .select({
        id: returnRequests.id,
        orderId: orders.id,
        orderNumber: orders.orderNumber,
        customer: orders.customerName,
        reason: returnRequests.reason,
        status: returnRequests.status,
        createdAt: returnRequests.createdAt,
      })
      .from(returnRequests)
      .innerJoin(orders, eq(returnRequests.orderId, orders.id))
      .orderBy(desc(returnRequests.createdAt))
      .limit(100),
  );
}

export async function listAdminBanners() {
  "use cache";
  cacheTag(adminDataTag);
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  return withDbRetry(async () => db.select().from(banners).orderBy(asc(banners.position), asc(banners.id)));
}

export async function listAdminCoupons() {
  "use cache";
  cacheTag(adminDataTag);
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  return withDbRetry(async () => db.select().from(coupons).orderBy(desc(coupons.createdAt)));
}

export async function listTeam() {
  "use cache";
  cacheTag(adminDataTag);
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  return withDbRetry(async () =>
    db
      .select({
        id: adminUsers.id,
        name: adminUsers.name,
        email: adminUsers.email,
        role: adminUsers.role,
        isActive: adminUsers.isActive,
      })
      .from(adminUsers)
      .orderBy(asc(adminUsers.createdAt)),
  );
}

/** The store settings as the admin settings page shows them. */
export async function getAdminSettings() {
  "use cache";
  cacheTag(adminDataTag);
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  return getStoreSettings();
}

/** The latest entries of the audit trail. Every entry is written by logAdminAction, which also clears this cache. */
export async function listAuditLogs() {
  "use cache";
  cacheTag(adminDataTag);
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  return withDbRetry(async () => db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(200));
}
