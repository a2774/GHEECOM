import { randomInt } from "node:crypto";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";

import { bestSalePrice, liveSales } from "@/lib/sales";
import { db, withDbRetry } from "@/server/db";
import {
  addresses,
  cartItems,
  carts,
  coupons,
  orderItems,
  orders,
  payments,
  products,
  productVariants,
  returnRequests,
  users,
} from "@/server/db/schema";

import { notifyOwner } from "./notifications";
import { canCustomerCancel, canTransition, type OrderStatus } from "./order-rules";
import { withItemImages } from "./order-images";
import { describeDiscounts, priceCart } from "./pricing";
import { getSales } from "./sales";
import { getStoreSettings } from "./settings";
import { mergeStockChanges, type StockChange } from "./stock-changes";

export class OrderError extends Error {}

export type PaymentMethod = "cod" | "razorpay";

export function isServiceablePincode(pincode: string) {
  return /^[1-9]\d{5}$/.test(pincode);
}

function createOrderNumber() {
  const date = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  return `GHE-${date}-${randomInt(100_000, 999_999)}`;
}

function formatAddress(address: typeof addresses.$inferSelect) {
  return [
    address.house,
    address.locality,
    address.landmark,
    `${address.city}, ${address.state} ${address.pincode}`,
    `Phone: ${address.phone}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export async function placeOrder(
  userId: string,
  input: { addressId: number; method: PaymentMethod; idempotencyKey: string },
) {
  const [{ codEnabled, shippingPaise, offers }, allSales] = await Promise.all([getStoreSettings(), getSales()]);
  // Read before the transaction; the cart page showed the same sale prices.
  const sales = liveSales(allSales, new Date());
  if (input.method === "cod" && !codEnabled) {
    throw new OrderError("Cash on delivery is not available.");
  }

  const result = await withDbRetry(async () =>
    db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.idempotencyKey, input.idempotencyKey), eq(orders.userId, userId)));
      if (existing) return { order: existing, created: false };

      const [address] = await tx
        .select()
        .from(addresses)
        .where(and(eq(addresses.id, input.addressId), eq(addresses.userId, userId)));
      if (!address) throw new OrderError("Choose a delivery address.");
      if (!isServiceablePincode(address.pincode)) {
        throw new OrderError("We cannot deliver to this PIN code.");
      }

      const [user] = await tx.select({ email: users.email }).from(users).where(eq(users.id, userId));
      if (!user) throw new OrderError("Log in to continue.");

      const cartLines = await tx
        .select({
          variantId: productVariants.id,
          productId: products.id,
          quantity: cartItems.quantity,
          stock: productVariants.stock,
          unitPricePaise: productVariants.pricePaise,
          size: productVariants.size,
          color: productVariants.color,
          sku: productVariants.sku,
          title: products.title,
          status: products.status,
        })
        .from(cartItems)
        .innerJoin(productVariants, eq(cartItems.variantId, productVariants.id))
        .innerJoin(products, eq(productVariants.productId, products.id))
        .where(eq(cartItems.userId, userId))
        .for("update", { of: productVariants });
      // Each piece at its price after any live sale, the price the order records and charges.
      const lines = cartLines.map((line) => ({
        ...line,
        unitPricePaise: bestSalePrice(line.unitPricePaise, line.productId, sales).pricePaise,
      }));

      if (lines.length === 0) throw new OrderError("Your cart is empty.");
      for (const line of lines) {
        if (line.status !== "active" || line.stock < line.quantity) {
          throw new OrderError(`${line.title} is no longer available in that quantity. Update your cart.`);
        }
      }

      const [saved] = await tx
        .select({ coupon: coupons })
        .from(carts)
        .innerJoin(coupons, eq(carts.couponId, coupons.id))
        .where(eq(carts.userId, userId))
        .for("update", { of: coupons });

      const totals = priceCart({
        lines,
        offers,
        coupon: saved?.coupon,
        couponCode: saved?.coupon.code,
        prepaid: input.method === "razorpay",
      });
      if (saved && totals.couponError) throw new OrderError(totals.couponError);
      const couponUsed = totals.discounts.some(({ kind }) => kind === "coupon");

      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber: createOrderNumber(),
          userId,
          idempotencyKey: input.idempotencyKey,
          customerName: address.fullName,
          customerEmail: user.email,
          customerPhone: address.phone,
          shippingAddress: formatAddress(address),
          // Every new order starts as Pending. The owner confirms a cash on delivery order by hand; an
          // online order confirms itself when its payment arrives (markPaymentPaid).
          status: "pending",
          paymentMethod: input.method === "cod" ? "Cash on delivery" : "Razorpay",
          subtotalPaise: totals.subtotalPaise,
          discountPaise: totals.discountPaise,
          discountNote: totals.discounts.length > 0 ? describeDiscounts(totals.discounts) : null,
          shippingPaise,
          totalPaise: totals.totalPaise + shippingPaise,
        })
        .returning();

      await tx.insert(orderItems).values(
        lines.map((line) => ({
          orderId: order.id,
          variantId: line.variantId,
          title: line.title,
          size: line.size,
          color: line.color,
          sku: line.sku,
          unitPricePaise: line.unitPricePaise,
          quantity: line.quantity,
        })),
      );

      await adjustStock(
        tx,
        lines.map((line) => ({ variantId: line.variantId, change: -line.quantity })),
      );

      if (saved && couponUsed) {
        await tx
          .update(coupons)
          .set({ usedCount: sql`${coupons.usedCount} + 1` })
          .where(eq(coupons.id, saved.coupon.id));
      }

      if (input.method === "cod") await clearCart(tx, userId);
      return { order, created: true };
    }),
  );

  if (result.created && input.method === "cod") await announceOrder(result.order);
  return result.order;
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function clearCart(tx: Transaction, userId: string) {
  await tx.delete(cartItems).where(eq(cartItems.userId, userId));
  await tx.update(carts).set({ couponId: null }).where(eq(carts.userId, userId));
}

async function announceOrder(order: typeof orders.$inferSelect) {
  await notifyOwner({
    subject: `New order ${order.orderNumber}`,
    text: `${order.customerName} placed order ${order.orderNumber} by ${order.paymentMethod}. Open Orders in the admin panel and confirm it.`,
    replyTo: order.customerEmail,
  });
}

/**
 * Adds a number to the stock of each variant (a negative number takes stock away) in one database
 * statement, instead of one round trip per variant while the order is locked.
 */
async function adjustStock(tx: Transaction, changes: StockChange[]) {
  const merged = mergeStockChanges(changes);
  if (merged.length === 0) return;

  const values = sql.join(
    merged.map(({ variantId, change }) => sql`(${variantId}::int, ${change}::int)`),
    sql`, `,
  );
  await tx.execute(
    sql`update product_variants set stock = product_variants.stock + v.change from (values ${values}) as v(id, change) where product_variants.id = v.id`,
  );
}

async function restock(tx: Transaction, orderId: number) {
  const items = await tx
    .select({ variantId: orderItems.variantId, quantity: orderItems.quantity })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));
  await adjustStock(
    tx,
    items.flatMap(({ variantId, quantity }) => (variantId ? [{ variantId, change: quantity }] : [])),
  );
}

export async function cancelOrderById(orderId: number, userId?: string) {
  return withDbRetry(async () =>
    db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), userId ? eq(orders.userId, userId) : undefined))
        .for("update");
      if (!order) throw new OrderError("Order not found.");

      const allowed = userId ? canCustomerCancel(order.status) : canTransition(order.status, "cancelled");
      if (!allowed) throw new OrderError("This order can no longer be cancelled.");

      await tx
        .update(orders)
        .set({ status: "cancelled", updatedAt: new Date() })
        .where(eq(orders.id, orderId));
      await restock(tx, orderId);
    }),
  );
}

export async function recordPayment(orderId: number, providerOrderId: string, amountPaise: number) {
  await withDbRetry(async () =>
    db
      .insert(payments)
      .values({ orderId, provider: "razorpay", providerOrderId, amountPaise })
      .onConflictDoNothing(),
  );
}

// Safe to call twice: the browser callback and the webhook can both report one payment.
export async function markPaymentPaid(providerOrderId: string, providerPaymentId: string) {
  const order = await withDbRetry(async () =>
    db.transaction(async (tx) => {
      const [payment] = await tx
        .select()
        .from(payments)
        .where(eq(payments.providerOrderId, providerOrderId))
        .for("update");
      if (!payment) throw new OrderError("Payment not found.");
      if (payment.status === "paid") return null;

      await tx
        .update(payments)
        .set({ status: "paid", providerPaymentId, updatedAt: new Date() })
        .where(eq(payments.id, payment.id));
      const [updated] = await tx
        .update(orders)
        .set({ paymentStatus: "paid", status: "confirmed", updatedAt: new Date() })
        .where(and(eq(orders.id, payment.orderId), eq(orders.status, "pending")))
        .returning();
      if (updated?.userId) await clearCart(tx, updated.userId);
      if (updated) return { order: updated, late: false };

      // The customer closed the payment window, so the order was cancelled and
      // restocked, but the bank captured the money later (common with UPI).
      // Keep the money visible and ask the owner to refund or re-confirm.
      const [late] = await tx
        .update(orders)
        .set({
          paymentStatus: "paid",
          notes: sql`concat_ws(E'\n', ${orders.notes}, 'Payment captured after the order was cancelled. Refund it or re-confirm the order.')`,
          updatedAt: new Date(),
        })
        .where(and(eq(orders.id, payment.orderId), eq(orders.status, "cancelled")))
        .returning();
      return late ? { order: late, late: true } : null;
    }),
  );
  if (!order) return;
  if (!order.late) {
    await announceOrder(order.order);
    return;
  }
  await notifyOwner({
    subject: `Action needed: payment on cancelled order ${order.order.orderNumber}`,
    text: `Razorpay captured a payment for ${order.order.orderNumber} after it was cancelled. Refund it from Razorpay or re-confirm the order if stock allows.`,
    replyTo: order.order.customerEmail,
  });
}

// Safe to call twice: stock is returned only on the first failure.
export async function markPaymentFailed(providerOrderId: string) {
  await withDbRetry(async () =>
    db.transaction(async (tx) => {
      const [payment] = await tx
        .select()
        .from(payments)
        .where(eq(payments.providerOrderId, providerOrderId))
        .for("update");
      if (!payment || payment.status !== "created") return;

      await tx
        .update(payments)
        .set({ status: "failed", updatedAt: new Date() })
        .where(eq(payments.id, payment.id));
      const cancelled = await tx
        .update(orders)
        .set({ status: "cancelled", paymentStatus: "failed", updatedAt: new Date() })
        .where(and(eq(orders.id, payment.orderId), eq(orders.status, "pending")))
        .returning({ id: orders.id });
      if (cancelled.length > 0) await restock(tx, payment.orderId);
    }),
  );
}

export async function requestReturn(orderId: number, userId: string, reason: string) {
  await withDbRetry(async () =>
    db.transaction(async (tx) => {
      const [order] = await tx
        .select({ status: orders.status })
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
        .for("update");
      if (!order || !canTransition(order.status, "return_requested")) {
        throw new OrderError("This order cannot be returned.");
      }
      await tx.insert(returnRequests).values({ orderId, reason });
      await tx
        .update(orders)
        .set({ status: "return_requested", updatedAt: new Date() })
        .where(eq(orders.id, orderId));
    }),
  );
}

/** The customer's orders, newest first, each with its items and their photos (for the thumbnails in the list). */
export async function listCustomerOrders(userId: string) {
  return withDbRetry(async () => {
    const rows = await db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt));
    if (rows.length === 0) return rows.map((row) => ({ ...row, items: [] as { color: string; imageId: string | null }[] }));

    const items = await withItemImages(
      await db
        .select({ orderId: orderItems.orderId, variantId: orderItems.variantId, color: orderItems.color })
        .from(orderItems)
        .where(inArray(orderItems.orderId, rows.map((row) => row.id)))
        .orderBy(asc(orderItems.id)),
    );
    return rows.map((row) => ({
      ...row,
      items: items.filter((item) => item.orderId === row.id).map(({ color, imageId }) => ({ color, imageId })),
    }));
  });
}

export async function getCustomerOrder(userId: string, orderNumber: string) {
  return withDbRetry(async () => {
    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.orderNumber, orderNumber), eq(orders.userId, userId)));
    if (!order) return null;

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    const [returnRequest] = await db
      .select()
      .from(returnRequests)
      .where(eq(returnRequests.orderId, order.id));
    return { order, items: await withItemImages(items), returnRequest: returnRequest ?? null };
  });
}

export type { OrderStatus };
