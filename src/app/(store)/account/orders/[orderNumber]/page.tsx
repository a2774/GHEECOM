import { Banknote, Check, CreditCard, Mail, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";

import { AccountNav } from "@/components/store/account-nav";
import { BackButton } from "@/components/store/back-button";
import { LoginPrompt } from "@/components/store/login-prompt";
import { OrderActions } from "@/components/store/order-actions";
import { OrderItemPhoto } from "@/components/store/order-item-photo";
import { poppinsClass } from "@/lib/fonts/poppins";
import { formatPaise } from "@/lib/format";
import { supportEmail } from "@/lib/site";
import { getCustomerSession } from "@/server/auth/customer-session";
import {
  canCustomerCancel,
  canTransition,
  customerStatusLabel,
  isCashOnDelivery,
  orderStatusLabel,
  type OrderStatus,
} from "@/server/services/order-rules";
import { getCustomerOrder } from "@/server/services/orders";

export const metadata: Metadata = {
  title: "Order details | Ganga Handmade Export",
  robots: { index: false, follow: false },
};

type Params = { params: Promise<{ orderNumber: string }> };

const cardClass = "rounded-xl border border-[#ebe6df] bg-white";
const cardHeadingClass = "text-sm font-semibold tracking-wide text-[#777] uppercase";

const placedOn = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

const statusStyles: Record<OrderStatus, string> = {
  pending: "bg-[#fdf1d6] text-[#8a5a00]",
  confirmed: "bg-[#e7f0fb] text-[#1f4f8a]",
  processing: "bg-[#e7f0fb] text-[#1f4f8a]",
  packed: "bg-[#efe9fb] text-[#5a3f8f]",
  shipped: "bg-[#e7f0fb] text-[#1f4f8a]",
  delivered: "bg-[#e8f5ec] text-[#18733c]",
  cancelled: "bg-[#fdecea] text-[#b3261e]",
  return_requested: "bg-[#fdf0e3] text-[#9a4a00]",
  returned: "bg-[#f0ece6] text-[#555]",
  refunded: "bg-[#f0ece6] text-[#555]",
};

/** The steps of a normal order, as the progress line shows them. "Being made" counts as Confirmed. */
const journey = [
  { status: "pending", label: "Ordered" },
  { status: "confirmed", label: "Confirmed" },
  { status: "packed", label: "Packed" },
  { status: "shipped", label: "Shipped" },
  { status: "delivered", label: "Delivered" },
] as const;
const progress: OrderStatus[] = ["pending", "confirmed", "processing", "packed", "shipped", "delivered"];

function Tracker({ status }: { status: OrderStatus }) {
  const afterDelivery = status === "return_requested" || status === "returned" || status === "refunded";
  const reached = progress.indexOf(afterDelivery ? "delivered" : status);

  return (
    <ol aria-label="Order progress" className="mt-6 flex items-start">
      {journey.map((step, index) => {
        const done = reached >= progress.indexOf(step.status);
        return (
          <li key={step.status} className="relative flex flex-1 flex-col items-center text-center">
            {index > 0 && (
              <span
                aria-hidden="true"
                className={`absolute top-3 right-1/2 left-[-50%] h-0.5 ${done ? "bg-[#18733c]" : "bg-[#e5dfd6]"}`}
              />
            )}
            <span
              className={`relative z-10 flex size-6 items-center justify-center rounded-full ${
                done ? "bg-[#18733c] text-white" : "border-2 border-[#d9d2c7] bg-white"
              }`}
            >
              {done && <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />}
            </span>
            <span className={`mt-2 text-[0.7rem] font-medium sm:text-xs ${done ? "text-[#111]" : "text-[#999]"}`}>
              {step.label}
              <span className="sr-only">{done ? " (done)" : " (not yet)"}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Notice({ tone, children }: { tone: "red" | "amber" | "green" | "grey"; children: ReactNode }) {
  const tones = {
    red: "border-[#f0c9c5] bg-[#fdf3f2] text-[#8c1d18]",
    amber: "border-[#f0e2b6] bg-[#fffbf0] text-[#5c4a1a]",
    green: "border-[#cfe8d6] bg-[#eef8f1] text-[#14532d]",
    grey: "border-[#e5dfd6] bg-[#faf7f2] text-[#444]",
  };
  return <div className={`mt-5 rounded-lg border px-4 py-3 text-sm leading-relaxed ${tones[tone]}`}>{children}</div>;
}

function PriceRow({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex justify-between gap-4 ${className}`}>
      <dt>{label}</dt>
      <dd className="whitespace-nowrap tabular-nums">{children}</dd>
    </div>
  );
}

async function OrderDetail({ params }: Params) {
  const { orderNumber } = await params;
  const session = await getCustomerSession();
  if (!session?.user?.id) return <LoginPrompt message="Log in to see this order." href="/account/orders" />;

  const result = await getCustomerOrder(session.user.id, orderNumber);
  if (!result) notFound();
  const { order, items, returnRequest } = result;

  const cash = isCashOnDelivery(order.paymentMethod);
  const paid = order.paymentStatus === "paid";
  const pieces = items.reduce((total, { quantity }) => total + quantity, 0);
  // The saved address ends with a "Phone: ..." line; the phone is shown on its own.
  const addressLines = order.shippingAddress
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !/^phone:/i.test(line));
  const paymentLabel = paid
    ? "Paid"
    : order.paymentStatus === "refunded"
      ? "Refunded"
      : order.paymentStatus === "failed"
        ? "Payment failed"
        : cash
          ? "Pay on delivery"
          : "Payment pending";
  const paymentTone = paid ? "bg-[#e8f5ec] text-[#18733c]" : order.paymentStatus === "failed" ? "bg-[#fdecea] text-[#b3261e]" : "bg-[#f0ece6] text-[#555]";

  let notice: ReactNode = null;
  if (order.status === "cancelled") {
    notice = (
      <Notice tone="red">
        <strong className="font-semibold">This order was cancelled.</strong>
        {paid && " You paid online, so contact us and we will arrange your refund."}
      </Notice>
    );
  } else if (order.status === "return_requested") {
    notice = (
      <Notice tone="amber">
        <strong className="font-semibold">Return requested.</strong> We will review it and get back to you.
        {returnRequest && <span className="mt-1 block">Your reason: {returnRequest.reason}</span>}
      </Notice>
    );
  } else if (order.status === "returned" || order.status === "refunded") {
    notice = (
      <Notice tone={order.status === "refunded" ? "green" : "grey"}>
        <strong className="font-semibold">{orderStatusLabel(order.status)}.</strong>
        {order.status === "returned" ? " We have received the carpet back." : " The money has been returned to you."}
      </Notice>
    );
  } else if (order.status === "pending" && !cash && !paid) {
    notice = (
      <Notice tone="amber">
        <strong className="font-semibold">Waiting for your payment.</strong> The order is confirmed once the payment arrives.
      </Notice>
    );
  } else if (returnRequest && returnRequest.status === "rejected") {
    notice = (
      <Notice tone="grey">
        Your return request was not accepted. Contact us if you have a question about it.
      </Notice>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
      <div className="space-y-5">
        <section aria-label="Order status" className={`${cardClass} p-4 sm:p-6`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-[#777]">Order number</p>
              <p className="text-lg font-semibold tracking-wide text-[#111]">{order.orderNumber}</p>
              <p className="mt-1 text-sm text-[#666]">Placed on {placedOn.format(order.createdAt)}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[order.status]}`}>
              {customerStatusLabel(order.status, order.paymentMethod)}
            </span>
          </div>

          {order.status !== "cancelled" && <Tracker status={order.status} />}
          {notice}

          {order.trackingNumber && (
            <div className="mt-5 flex items-start gap-3 rounded-lg bg-[#f6f4f1] px-4 py-3 text-sm text-[#444]">
              <Truck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#6b1a1a]" />
              <p>
                Shipped with <span className="font-medium text-[#111]">{order.courier || "our courier"}</span>. Tracking
                number <span className="font-semibold tracking-wide text-[#111]">{order.trackingNumber}</span>
              </p>
            </div>
          )}
        </section>

        <section aria-labelledby="items-heading" className={cardClass}>
          <h2 id="items-heading" className="border-b border-[#f0ece6] px-4 py-3.5 text-base font-semibold text-[#111] sm:px-6">
            {pieces} {pieces === 1 ? "item" : "items"} in this order
          </h2>
          <ul className="divide-y divide-[#f0ece6]">
            {items.map((item) => (
              <li key={item.id} className="flex gap-4 px-4 py-4 sm:px-6">
                <OrderItemPhoto imageId={item.imageId} color={item.color} className="size-20" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-[0.95rem] leading-snug font-medium text-[#111]">{item.title}</p>
                      <p className="mt-1 text-sm text-[#666]">
                        Colour: <span className="capitalize">{item.color}</span> · Size: {item.size}
                      </p>
                      <p className="text-sm text-[#666]">Qty: {item.quantity}</p>
                    </div>
                    <div className="shrink-0 sm:text-right">
                      <p className="text-base font-semibold text-[#111] tabular-nums">
                        {formatPaise(item.unitPricePaise * item.quantity)}
                      </p>
                      {item.quantity > 1 && (
                        <p className="text-xs text-[#777]">{formatPaise(item.unitPricePaise)} each</p>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
        <section aria-labelledby="address-heading" className={`${cardClass} p-5`}>
          <h2 id="address-heading" className={cardHeadingClass}>
            Delivery address
          </h2>
          <div className="mt-3 text-sm leading-relaxed text-[#444]">
            <p className="text-[0.95rem] font-semibold text-[#111]">{order.customerName}</p>
            {addressLines.map((line, index) => (
              <p key={index}>{line}</p>
            ))}
            <p className="mt-1">
              Phone: <span className="font-medium text-[#111]">{order.customerPhone}</span>
            </p>
          </div>
        </section>

        <section aria-labelledby="payment-heading" className={cardClass}>
          <h2 id="payment-heading" className={`${cardHeadingClass} border-b border-[#f0ece6] px-5 py-3.5`}>
            Payment
          </h2>
          <div className="flex items-center justify-between gap-3 px-5 pt-4">
            <p className="flex items-center gap-2 text-sm font-medium text-[#111]">
              {cash ? (
                <Banknote aria-hidden="true" className="size-4 text-[#6b1a1a]" />
              ) : (
                <CreditCard aria-hidden="true" className="size-4 text-[#6b1a1a]" />
              )}
              {cash ? "Cash on delivery" : "Online payment"}
            </p>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${paymentTone}`}>{paymentLabel}</span>
          </div>
          <dl className="space-y-3 px-5 py-4 text-[0.95rem] text-[#333]">
            <PriceRow label={`Price (${pieces} ${pieces === 1 ? "item" : "items"})`}>{formatPaise(order.subtotalPaise)}</PriceRow>
            {order.discountPaise > 0 && (
              <PriceRow label="Discounts">
                <span className="text-[#18733c]">−{formatPaise(order.discountPaise)}</span>
              </PriceRow>
            )}
            {order.discountNote && <p className="-mt-1.5 text-xs text-[#777]">{order.discountNote}</p>}
            <PriceRow label="Delivery charges">
              {order.shippingPaise === 0 ? <span className="text-[#18733c]">Free</span> : formatPaise(order.shippingPaise)}
            </PriceRow>
            <PriceRow
              label={cash && !paid ? "Amount to pay" : "Total amount"}
              className="border-t border-dashed border-[#e5dfd6] pt-3.5 text-base font-semibold text-[#111]"
            >
              {formatPaise(order.totalPaise)}
            </PriceRow>
          </dl>
        </section>

        <OrderActions
          orderId={order.id}
          orderNumber={order.orderNumber}
          canCancel={canCustomerCancel(order.status)}
          canReturn={canTransition(order.status, "return_requested") && !returnRequest}
        />

        <section aria-labelledby="help-heading" className={`${cardClass} p-5`}>
          <h2 id="help-heading" className="text-[0.95rem] font-semibold text-[#111]">
            Need help with this order?
          </h2>
          <p className="mt-1 text-sm text-[#666]">Tell us your order number and we will sort it out.</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium">
            <Link href="/contact" className="text-[#007185] hover:text-[#c7511f] hover:underline">
              Contact us
            </Link>
            <a href={`mailto:${supportEmail}?subject=Order ${order.orderNumber}`} className="flex items-center gap-1.5 text-[#007185] hover:text-[#c7511f] hover:underline">
              <Mail aria-hidden="true" className="size-4" />
              Email us
            </a>
          </div>
        </section>
      </aside>
    </div>
  );
}

function OrderSkeleton() {
  const pulse = "animate-pulse rounded-xl bg-[#ebe6df] motion-reduce:animate-none";
  return (
    <div aria-busy="true" aria-label="Loading the order" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
      <div className="space-y-5">
        <div className={`h-48 ${pulse}`} />
        <div className={`h-56 ${pulse}`} />
      </div>
      <div className={`h-96 ${pulse}`} />
    </div>
  );
}

export default function OrderDetailPage({ params }: Params) {
  return (
    <main className={`bg-[#f6f4f1] ${poppinsClass}`}>
      <div className="mx-auto w-full max-w-6xl px-4 pt-[7.5rem] pb-16 sm:px-6 lg:px-8 lg:pt-32">
        <div className="flex items-center gap-3">
          <BackButton fallbackHref="/account/orders" className="h-9 shrink-0 px-3 text-sm" />
          <h1 className="text-xl font-semibold text-[#111] sm:text-2xl">Order details</h1>
        </div>
        <div className="mt-4 mb-5">
          <AccountNav />
        </div>
        <Suspense fallback={<OrderSkeleton />}>
          <OrderDetail params={params} />
        </Suspense>
      </div>
    </main>
  );
}
