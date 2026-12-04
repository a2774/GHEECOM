import { and, count, desc, eq, gte, lte, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { ENQUIRY_TYPES, isEnquiryType } from "@/lib/catalog-taxonomy";
import { formatPaise } from "@/lib/format";
import { db, withDbRetry } from "@/server/db";
import { enquiries, orders, products, productVariants, returnRequests, reviews, users } from "@/server/db/schema";

import { lowStockThreshold } from "./admin";
import { adminDataTag } from "./admin-cache";

export type NoticeKind = "order" | "cancelled" | "return" | "enquiry" | "review" | "customer";

/** One thing that happened in the shop, for the bell in the header and the Notifications page. */
export type Notice = {
  id: string;
  kind: NoticeKind;
  title: string;
  text: string;
  /** When it happened (ISO time). */
  at: string;
  href: string;
};

/** Work waiting for the owner right now, such as orders to ship. */
export type TodoItem = { key: string; label: string; count: number; href: string };

export type AdminNotifications = { notices: Notice[]; todo: TodoItem[] };

const short = (value: string, max: number) => {
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const stars = (rating: number) => "★".repeat(Math.max(0, Math.min(5, rating)));

// An online order whose payment never arrived is not an order yet, so only cash on delivery orders
// and paid ones are news.
const realOrder = sql`(${orders.paymentMethod} ~* '(cash|cod)' or ${orders.paymentStatus} in ('paid', 'refunded'))`;
const since = sql`now() - interval '30 days'`;

/**
 * What happened in the shop in the last 30 days (new orders, cancelled orders, returns, enquiries,
 * reviews and new customers), newest first, and the work waiting right now.
 *
 * Cached, and cleared by every new order, enquiry, review or sign-up and every change in the panel,
 * so it is always up to date.
 */
export async function getAdminNotifications(limit = 30): Promise<AdminNotifications> {
  "use cache";
  cacheTag(adminDataTag);
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });

  return withDbRetry(async () => {
    const newOrdersQuery = db
      .select({
        id: orders.id,
        number: orders.orderNumber,
        name: orders.customerName,
        total: orders.totalPaise,
        method: orders.paymentMethod,
        paid: orders.paymentStatus,
        at: orders.createdAt,
      })
      .from(orders)
      .where(and(gte(orders.createdAt, since), realOrder))
      .orderBy(desc(orders.createdAt))
      .limit(limit);

    const cancelledQuery = db
      .select({ id: orders.id, number: orders.orderNumber, name: orders.customerName, total: orders.totalPaise, at: orders.updatedAt })
      .from(orders)
      .where(and(eq(orders.status, "cancelled"), gte(orders.updatedAt, since), realOrder))
      .orderBy(desc(orders.updatedAt))
      .limit(limit);

    const returnsQuery = db
      .select({ id: returnRequests.id, number: orders.orderNumber, reason: returnRequests.reason, at: returnRequests.createdAt })
      .from(returnRequests)
      .innerJoin(orders, eq(returnRequests.orderId, orders.id))
      .where(gte(returnRequests.createdAt, since))
      .orderBy(desc(returnRequests.createdAt))
      .limit(limit);

    const enquiriesQuery = db
      .select({ id: enquiries.id, type: enquiries.type, name: enquiries.name, message: enquiries.message, at: enquiries.createdAt })
      .from(enquiries)
      .where(gte(enquiries.createdAt, since))
      .orderBy(desc(enquiries.createdAt))
      .limit(limit);

    const reviewsQuery = db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        body: reviews.body,
        status: reviews.status,
        product: products.title,
        at: reviews.createdAt,
      })
      .from(reviews)
      .innerJoin(products, eq(reviews.productId, products.id))
      .where(gte(reviews.createdAt, since))
      .orderBy(desc(reviews.createdAt))
      .limit(limit);

    const customersQuery = db
      .select({ id: users.id, name: users.name, email: users.email, at: users.createdAt })
      .from(users)
      .where(gte(users.createdAt, since))
      .orderBy(desc(users.createdAt))
      .limit(limit);

    const asNumber = (expression: ReturnType<typeof sql>) => sql<number>`${expression}`.mapWith(Number);
    const orderCountsQuery = db
      .select({
        toConfirm: asNumber(sql`count(*) filter (where ${orders.status} = 'pending' and ${realOrder})`),
        toShip: asNumber(sql`count(*) filter (where ${orders.status} in ('confirmed', 'processing', 'packed'))`),
        returns: asNumber(sql`count(*) filter (where ${orders.status} = 'return_requested')`),
      })
      .from(orders);
    const newEnquiriesQuery = db.select({ total: count() }).from(enquiries).where(eq(enquiries.status, "new"));
    const pendingReviewsQuery = db.select({ total: count() }).from(reviews).where(eq(reviews.status, "pending"));
    const lowStockQuery = db
      .select({ total: count() })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(and(lte(productVariants.stock, lowStockThreshold), eq(products.status, "active")));

    const [newOrders, cancelled, returns, enquiryRows, reviewRows, customers, [orderCounts], [newEnquiries], [pendingReviews], [lowStock]] =
      await Promise.all([
        newOrdersQuery,
        cancelledQuery,
        returnsQuery,
        enquiriesQuery,
        reviewsQuery,
        customersQuery,
        orderCountsQuery,
        newEnquiriesQuery,
        pendingReviewsQuery,
        lowStockQuery,
      ]);

    const notices: Notice[] = [
      ...newOrders.map((order) => ({
        id: `order-${order.id}`,
        kind: "order" as const,
        title: `New order ${order.number}`,
        text: [
          order.name,
          formatPaise(order.total),
          /cash|cod/i.test(order.method) ? "Cash on delivery" : order.paid === "paid" ? "Paid online" : "Online",
        ].join(" · "),
        at: order.at.toISOString(),
        href: `/admin/orders/${order.id}`,
      })),
      ...cancelled.map((order) => ({
        id: `cancelled-${order.id}`,
        kind: "cancelled" as const,
        title: `Order ${order.number} cancelled`,
        text: `${order.name} · ${formatPaise(order.total)}`,
        at: order.at.toISOString(),
        href: `/admin/orders/${order.id}`,
      })),
      ...returns.map((request) => ({
        id: `return-${request.id}`,
        kind: "return" as const,
        title: `Return asked for ${request.number}`,
        text: short(request.reason, 90),
        at: request.at.toISOString(),
        href: "/admin/returns",
      })),
      ...enquiryRows.map((enquiry) => ({
        id: `enquiry-${enquiry.id}`,
        kind: "enquiry" as const,
        title: `New enquiry: ${isEnquiryType(enquiry.type) ? ENQUIRY_TYPES[enquiry.type] : enquiry.type}`,
        text: `${enquiry.name}: ${short(enquiry.message, 80)}`,
        at: enquiry.at.toISOString(),
        href: "/admin/enquiries",
      })),
      ...reviewRows.map((review) => ({
        id: `review-${review.id}`,
        kind: "review" as const,
        title: `${stars(review.rating)} review on ${short(review.product, 40)}`,
        text: `${review.status === "pending" ? "Waiting for approval · " : ""}${short(review.body, 80)}`,
        at: review.at.toISOString(),
        href: "/admin/reviews",
      })),
      ...customers.map((customer) => ({
        id: `customer-${customer.id}`,
        kind: "customer" as const,
        title: "New customer signed up",
        text: customer.name?.trim() ? `${customer.name.trim()} · ${customer.email}` : customer.email,
        at: customer.at.toISOString(),
        href: "/admin/customers",
      })),
    ]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, limit);

    const todo: TodoItem[] = [
      { key: "confirm", label: plural(orderCounts.toConfirm, "order") + " to confirm", count: orderCounts.toConfirm, href: "/admin/orders?status=pending" },
      { key: "ship", label: plural(orderCounts.toShip, "order") + " to ship", count: orderCounts.toShip, href: "/admin/orders" },
      { key: "returns", label: plural(orderCounts.returns, "return") + " to check", count: orderCounts.returns, href: "/admin/returns" },
      { key: "enquiries", label: `${newEnquiries.total} new ${newEnquiries.total === 1 ? "enquiry" : "enquiries"}`, count: newEnquiries.total, href: "/admin/enquiries" },
      { key: "reviews", label: plural(pendingReviews.total, "review") + " to approve", count: pendingReviews.total, href: "/admin/reviews" },
      { key: "stock", label: `${plural(lowStock.total, "item")} low on stock`, count: lowStock.total, href: "/admin/inventory" },
    ].filter((item) => item.count > 0);

    return { notices, todo };
  });
}
