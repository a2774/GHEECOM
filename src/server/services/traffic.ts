import { and, type AnyColumn, desc, gte, inArray, isNotNull, min, sql } from "drizzle-orm";
import { connection } from "next/server";

import { type DashboardRange, dashboardWindow, type PeriodFigure } from "@/lib/dashboard-range";
import { db, withDbRetry } from "@/server/db";
import {
  cartItems,
  newsletterSubscribers,
  orders,
  pageViews,
  products,
  productVariants,
  reviews,
  wishlistItems,
} from "@/server/db/schema";

type PageViewInput = {
  path: string;
  visitorId: string;
  sessionId: string;
  source: string;
  device: string;
  country: string | null;
};

export async function recordPageView(view: PageViewInput) {
  await db.insert(pageViews).values(view);
}

/** True when the database has no page_views table yet (Postgres error 42P01, undefined table). */
function isMissingTable(error: unknown) {
  let current = error as { code?: string; cause?: unknown } | undefined;
  for (let depth = 0; current && depth < 5; depth += 1) {
    if (current.code === "42P01") return true;
    current = current.cause as { code?: string; cause?: unknown } | undefined;
  }
  return false;
}

/** A shopper counts as "on the store now" when they opened a page in the last five minutes. */
const liveMinutes = 5;
/** A cart counts as abandoned once nothing has been added to it for an hour and no order followed. */
const abandonedAfterMinutes = 60;

type SqlChunk = ReturnType<typeof sql>;
const asNumber = (expression: SqlChunk) => sql<number>`${expression}`.mapWith(Number);
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

/**
 * Everything on the admin Shop stats page for `range`, read fresh on every load so "on the store now"
 * is current. Visits come from the page_views table (filled by the store's page-view tracker); orders,
 * revenue and the shopper figures come from the orders, wishlist, reviews, subscribers and carts.
 */
export async function getShopStats(range: DashboardRange) {
  // Live numbers ("on the store now"): always read at request time, never prerendered.
  await connection();
  const now = new Date();
  const window = dashboardWindow(range, now);
  // The pattern is one of three fixed strings from dashboardWindow, never user input.
  const bucketOf = (column: AnyColumn) =>
    sql<string>`to_char(${column} at time zone 'Asia/Kolkata', ${sql.raw(`'${window.bucketFormat}'`)})`;
  const current = (column: AnyColumn) => sql`${column} >= ${window.start}`;
  const counted = sql`${orders.status} not in ('cancelled', 'refunded')`;
  const previous = (column: AnyColumn) =>
    sql`${column} >= ${window.previousStart} and ${column} < ${window.previousEnd}`;

  return withDbRetry(async () => {
    // When visits started to be counted, or no table yet (its migration has not been run).
    let needsSetup = false;
    let trackingSince: Date | null = null;
    try {
      const [first] = await db.select({ at: min(pageViews.createdAt) }).from(pageViews);
      trackingSince = first?.at ? new Date(first.at) : null;
    } catch (error) {
      if (!isMissingTable(error)) throw error;
      needsSetup = true;
    }

    // Conversion only uses orders placed since visits were counted, never orders without visits.
    const tracked = trackingSince ? sql`${orders.createdAt} >= ${trackingSince}` : sql`false`;
    const orderBucket = bucketOf(orders.createdAt);

    const [[orderTotals], orderSeries, shopper, traffic] = await Promise.all([
      db
        .select({
          orders: asNumber(sql`count(*) filter (where ${current(orders.createdAt)} and ${counted})`),
          previousOrders: asNumber(sql`count(*) filter (where ${previous(orders.createdAt)} and ${counted})`),
          revenue: asNumber(sql`coalesce(sum(${orders.totalPaise}) filter (where ${current(orders.createdAt)} and ${counted}), 0)`),
          previousRevenue: asNumber(
            sql`coalesce(sum(${orders.totalPaise}) filter (where ${previous(orders.createdAt)} and ${counted}), 0)`,
          ),
          trackedOrders: asNumber(sql`count(*) filter (where ${current(orders.createdAt)} and ${counted} and ${tracked})`),
          previousTrackedOrders: asNumber(
            sql`count(*) filter (where ${previous(orders.createdAt)} and ${counted} and ${tracked})`,
          ),
        })
        .from(orders)
        .where(gte(orders.createdAt, window.previousStart)),
      db
        .select({
          bucket: orderBucket,
          orders: asNumber(sql`count(*)`),
          revenue: asNumber(sql`coalesce(sum(${orders.totalPaise}), 0)`),
          trackedOrders: asNumber(sql`count(*) filter (where ${tracked})`),
        })
        .from(orders)
        .where(and(current(orders.createdAt), counted))
        .groupBy(orderBucket),
      shopperStats(),
      needsSetup ? null : trafficStats(),
    ]);

    const ordersByBucket = new Map(orderSeries.map((row) => [row.bucket, row]));
    const visitsByBucket = new Map((traffic?.series ?? []).map((row) => [row.bucket, row]));
    const visits: PeriodFigure = { current: traffic?.totals.visits ?? 0, previous: traffic?.totals.previousVisits ?? 0 };

    return {
      range,
      compareLabel: window.compareLabel,
      periodStart: window.start.toISOString(),
      updatedAt: now.toISOString(),
      needsSetup,
      trackingSince: trackingSince?.toISOString() ?? null,
      liveNow: traffic?.liveNow ?? 0,
      visits,
      visitors: { current: traffic?.totals.visitors ?? 0, previous: traffic?.totals.previousVisitors ?? 0 } satisfies PeriodFigure,
      views: { current: traffic?.totals.views ?? 0, previous: traffic?.totals.previousViews ?? 0 } satisfies PeriodFigure,
      newVisitors: traffic?.newVisitors ?? 0,
      orders: { current: orderTotals.orders, previous: orderTotals.previousOrders } satisfies PeriodFigure,
      revenue: { current: orderTotals.revenue, previous: orderTotals.previousRevenue } satisfies PeriodFigure,
      trackedOrders: orderTotals.trackedOrders,
      // Percent of visits that ended in an order, to one decimal place.
      conversion: {
        current: pct(orderTotals.trackedOrders, visits.current),
        previous: pct(orderTotals.previousTrackedOrders, visits.previous),
      } satisfies PeriodFigure,
      // Every point of the period, including empty ones, so the charts have no gaps.
      series: window.buckets.map(({ key, label, title, upcoming = false }) => {
        const sales = ordersByBucket.get(key);
        const views = visitsByBucket.get(key);
        return {
          key,
          label,
          title,
          upcoming,
          visits: views?.visits ?? 0,
          visitors: views?.visitors ?? 0,
          views: views?.views ?? 0,
          orders: sales?.orders ?? 0,
          revenue: sales?.revenue ?? 0,
          conversion: pct(sales?.trackedOrders ?? 0, views?.visits ?? 0),
        };
      }),
      // Visits a point for each of the main sources, for the "All traffic" menu of the Visits chart.
      sourceSeries: (traffic?.sources ?? []).map(({ source }) => ({
        source,
        visits: window.buckets.map(({ key }) => traffic?.sourceBuckets.get(`${key}|${source}`) ?? 0),
      })),
      sources: traffic?.sources ?? [],
      devices: traffic?.devices ?? [],
      countries: traffic?.countries ?? [],
      pages: traffic?.pages ?? [],
      funnel: {
        visits: visits.current,
        productVisits: traffic?.totals.productVisits ?? 0,
        cartVisits: traffic?.totals.cartVisits ?? 0,
        checkoutVisits: traffic?.totals.checkoutVisits ?? 0,
        orders: orderTotals.trackedOrders,
      },
      shopper: { ...shopper, countries: traffic?.countryCount ?? 0 },
    };
  });

  /** Wishlist saves, new subscribers, reviews, repeat buyers, cities and abandoned carts. */
  async function shopperStats() {
    const buyer = sql`coalesce(${orders.userId}, lower(${orders.customerEmail}))`;
    // The address's town line is "City, State 123456" (see formatAddress in the orders service).
    const city = sql`lower(trim(substring(${orders.shippingAddress} from '([^,\\n]+), [^\\n]* [0-9]{6}')))`;
    const state = sql`lower(trim(substring(${orders.shippingAddress} from ', ([^\\n]+) [0-9]{6}')))`;
    const lastAdded = sql`max(${cartItems.createdAt})`;

    const [[wishlist], [subscribers], [review], buyers, [reach], abandoned] = await Promise.all([
      db
        .select({
          saves: asNumber(sql`count(*) filter (where ${current(wishlistItems.createdAt)})`),
          shoppers: asNumber(sql`count(distinct ${wishlistItems.userId}) filter (where ${current(wishlistItems.createdAt)})`),
          products: asNumber(sql`count(distinct ${wishlistItems.productId}) filter (where ${current(wishlistItems.createdAt)})`),
          total: asNumber(sql`count(*)`),
        })
        .from(wishlistItems),
      db
        .select({
          current: asNumber(sql`count(*) filter (where ${current(newsletterSubscribers.consentedAt)})`),
          total: asNumber(sql`count(*)`),
        })
        .from(newsletterSubscribers),
      db
        .select({
          current: asNumber(sql`count(*) filter (where ${current(reviews.createdAt)})`),
          average: sql<number | null>`round(avg(${reviews.rating}) filter (where ${current(reviews.createdAt)}), 1)`.mapWith(
            (value) => (value === null ? null : Number(value)),
          ),
          pending: asNumber(sql`count(*) filter (where ${reviews.status} = 'pending')`),
        })
        .from(reviews),
      // A repeat buyer ordered in this period and has more than one order in all.
      db.execute<{ buyers: string; repeat: string }>(sql`
        select count(*) filter (where in_period > 0) as buyers,
               count(*) filter (where in_period > 0 and total > 1) as repeat
        from (
          select ${buyer} as buyer, count(*) as total,
                 count(*) filter (where ${current(orders.createdAt)}) as in_period
          from ${orders} where ${counted} group by 1
        ) per_buyer
      `),
      db
        .select({
          cities: asNumber(sql`count(distinct ${city})`),
          states: asNumber(sql`count(distinct ${state})`),
        })
        .from(orders)
        .where(and(current(orders.createdAt), counted)),
      db.execute<{ carts: string; value: string }>(sql`
        select count(*) as carts, coalesce(sum(value), 0) as value from (
          select ${cartItems.userId} as user_id, sum(${cartItems.quantity} * ${productVariants.pricePaise}) as value,
                 ${lastAdded} as last_added
          from ${cartItems} join ${productVariants} on ${productVariants.id} = ${cartItems.variantId}
          group by ${cartItems.userId}
          having ${lastAdded} >= ${window.start}
             and ${lastAdded} < now() - ${sql.raw(`interval '${abandonedAfterMinutes} minutes'`)}
        ) open_carts
        where not exists (
          select 1 from ${orders} where ${orders.userId} = open_carts.user_id and ${orders.createdAt} >= open_carts.last_added
        )
      `),
    ]);

    return {
      wishlist,
      subscribers,
      reviews: review,
      repeatBuyers: { buyers: Number(buyers.rows[0]?.buyers ?? 0), repeat: Number(buyers.rows[0]?.repeat ?? 0) },
      cities: reach.cities,
      states: reach.states,
      abandoned: { carts: Number(abandoned.rows[0]?.carts ?? 0), valuePaise: Number(abandoned.rows[0]?.value ?? 0) },
    };
  }

  /** Visitors, visits and page views, by point, source, device, country and page. */
  async function trafficStats() {
    const inCurrent = current(pageViews.createdAt);
    const inPrevious = previous(pageViews.createdAt);
    const visitBucket = bucketOf(pageViews.createdAt);
    const visitors = (where: SqlChunk) => asNumber(sql`count(distinct ${pageViews.visitorId}) filter (where ${where})`);
    const visits = (where: SqlChunk) => asNumber(sql`count(distinct ${pageViews.sessionId}) filter (where ${where})`);
    const distinctVisitors = asNumber(sql`count(distinct ${pageViews.visitorId})`);
    const distinctVisits = asNumber(sql`count(distinct ${pageViews.sessionId})`);

    const [[totals], series, sourceRows, sources, devices, countries, pages, [live], newVisitorRows] = await Promise.all([
      db
        .select({
          visitors: visitors(inCurrent),
          previousVisitors: visitors(inPrevious),
          visits: visits(inCurrent),
          previousVisits: visits(inPrevious),
          views: asNumber(sql`count(*) filter (where ${inCurrent})`),
          previousViews: asNumber(sql`count(*) filter (where ${inPrevious})`),
          productVisits: visits(sql`${inCurrent} and ${pageViews.path} like '/products/%'`),
          cartVisits: visits(sql`${inCurrent} and ${pageViews.path} = '/cart'`),
          checkoutVisits: visits(sql`${inCurrent} and ${pageViews.path} = '/checkout'`),
        })
        .from(pageViews)
        .where(gte(pageViews.createdAt, window.previousStart)),
      db
        .select({ bucket: visitBucket, visits: distinctVisits, visitors: distinctVisitors, views: asNumber(sql`count(*)`) })
        .from(pageViews)
        .where(inCurrent)
        .groupBy(visitBucket),
      db
        .select({ bucket: visitBucket, source: pageViews.source, visits: distinctVisits })
        .from(pageViews)
        .where(inCurrent)
        .groupBy(visitBucket, pageViews.source),
      db
        .select({ source: pageViews.source, visitors: distinctVisitors, visits: distinctVisits })
        .from(pageViews)
        .where(inCurrent)
        .groupBy(pageViews.source)
        .orderBy(desc(sql`count(distinct ${pageViews.sessionId})`))
        .limit(8),
      db.select({ device: pageViews.device, visitors: distinctVisitors }).from(pageViews).where(inCurrent).groupBy(pageViews.device),
      db
        .select({ country: pageViews.country, visitors: distinctVisitors })
        .from(pageViews)
        .where(and(inCurrent, isNotNull(pageViews.country)))
        .groupBy(pageViews.country)
        .orderBy(desc(sql`count(distinct ${pageViews.visitorId})`)),
      db
        .select({ path: pageViews.path, views: asNumber(sql`count(*)`), visitors: distinctVisitors })
        .from(pageViews)
        .where(inCurrent)
        .groupBy(pageViews.path)
        .orderBy(desc(sql`count(*)`))
        .limit(8),
      db
        .select({ visitors: distinctVisitors })
        .from(pageViews)
        .where(sql`${pageViews.createdAt} > now() - ${sql.raw(`interval '${liveMinutes} minutes'`)}`),
      // A visitor is new when their first page ever falls inside the period.
      db.execute<{ fresh: string }>(sql`
        select count(*) as fresh from (
          select min(${pageViews.createdAt}) as first_seen from ${pageViews}
          where ${pageViews.visitorId} in (select ${pageViews.visitorId} from ${pageViews} where ${inCurrent})
          group by ${pageViews.visitorId}
        ) seen where first_seen >= ${window.start}
      `),
    ]);

    // Product pages are listed by the product's name rather than its address.
    const slugOf = (path: string) => /^\/products\/([^/]+)$/.exec(path)?.[1];
    const slugs = pages.map(({ path }) => slugOf(path)).filter((slug): slug is string => Boolean(slug));
    const names = slugs.length
      ? await db.select({ slug: products.slug, title: products.title }).from(products).where(inArray(products.slug, slugs))
      : [];
    const titleBySlug = new Map(names.map(({ slug, title }) => [slug, title]));

    return {
      totals,
      series,
      sources,
      sourceBuckets: new Map(sourceRows.map((row) => [`${row.bucket}|${row.source}`, row.visits])),
      devices,
      countries: countries.slice(0, 6).map(({ country, visitors: total }) => ({ country: country ?? "", visitors: total })),
      countryCount: countries.length,
      pages: pages.map((page) => {
        const slug = slugOf(page.path);
        return { ...page, productTitle: slug ? (titleBySlug.get(slug) ?? null) : null };
      }),
      liveNow: live.visitors,
      newVisitors: Number(newVisitorRows.rows[0]?.fresh ?? 0),
    };
  }
}

export type ShopStats = Awaited<ReturnType<typeof getShopStats>>;
