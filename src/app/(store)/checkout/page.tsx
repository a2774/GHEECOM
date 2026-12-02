import { randomUUID } from "node:crypto";

import { desc, eq } from "drizzle-orm";
import { Check, ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { BackButton } from "@/components/store/back-button";
import { type CheckoutPricing, CheckoutForm } from "@/components/store/checkout-form";
import { LoginPrompt } from "@/components/store/login-prompt";
import { OrderItemPhoto } from "@/components/store/order-item-photo";
import { poppinsClass } from "@/lib/fonts/poppins";
import { formatPaise } from "@/lib/format";
import { getCustomerSession } from "@/server/auth/customer-session";
import { db, withDbRetry } from "@/server/db";
import { addresses } from "@/server/db/schema";
import { getCart } from "@/server/services/cart";
import type { CartPricing } from "@/server/services/pricing";
import { razorpayEnabled } from "@/server/services/razorpay";
import { getStoreSettings } from "@/server/services/settings";

export const metadata: Metadata = {
  title: "Checkout | Ganga Handmade Export",
  robots: { index: false, follow: false },
};

/** Cart, Checkout, Done: where the shopper is, like the steps on a shop app. */
function Steps() {
  const done = "flex items-center gap-1.5 text-[#18733c]";
  const number = "flex size-5 items-center justify-center rounded-full text-[0.65rem] font-semibold";
  return (
    <ol aria-label="Checkout steps" className="flex items-center gap-2 text-xs font-medium text-[#888] sm:text-sm">
      <li>
        <Link href="/cart" className={`${done} hover:underline`}>
          <span className={`${number} bg-[#18733c] text-white`}>
            <Check aria-hidden="true" className="size-3" strokeWidth={3} />
          </span>
          Cart
        </Link>
      </li>
      <li aria-hidden="true" className="h-px w-5 bg-[#d9d2c7] sm:w-10" />
      <li aria-current="step" className="flex items-center gap-1.5 text-[#111]">
        <span className={`${number} bg-[#111] text-white`}>2</span>
        Checkout
      </li>
      <li aria-hidden="true" className="h-px w-5 bg-[#d9d2c7] sm:w-10" />
      <li className="flex items-center gap-1.5">
        <span className={`${number} border border-[#ccc]`}>3</span>
        Done
      </li>
    </ol>
  );
}

function NothingToCheckOut() {
  return (
    <div className="flex flex-col items-center rounded-xl border border-[#ebe6df] bg-white px-6 py-14 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-[#f3f0eb]">
        <ShoppingBag aria-hidden="true" className="size-7 text-[#6b1a1a]" strokeWidth={1.75} />
      </span>
      <h2 className="mt-5 text-lg font-semibold text-[#111]">Your cart has nothing to check out</h2>
      <p className="mt-1 max-w-xs text-sm text-[#666]">Add a carpet to your cart, then come back here to order it.</p>
      <Link
        href="/cart"
        className="mt-6 flex h-11 items-center rounded-lg bg-[#111] px-6 text-sm font-semibold tracking-wide text-white uppercase transition-colors hover:bg-[#333]"
      >
        Back to cart
      </Link>
    </div>
  );
}

function CheckoutSkeleton() {
  const pulse = "animate-pulse rounded-xl bg-[#ebe6df] motion-reduce:animate-none";
  return (
    <div aria-busy="true" aria-label="Loading checkout" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
      <div className="space-y-5">
        <div className={`h-56 ${pulse}`} />
        <div className={`h-44 ${pulse}`} />
      </div>
      <div className={`h-96 ${pulse}`} />
    </div>
  );
}

async function Checkout() {
  const session = await getCustomerSession();
  if (!session?.user?.id) return <LoginPrompt message="Log in to check out." href="/checkout" />;
  const userId = session.user.id;

  const [cart, settings, saved] = await Promise.all([
    getCart(userId),
    getStoreSettings(),
    withDbRetry(async () =>
      db
        .select()
        .from(addresses)
        .where(eq(addresses.userId, userId))
        .orderBy(desc(addresses.isDefault), desc(addresses.createdAt)),
    ),
  ]);

  if (!cart.canCheckout) return <NothingToCheckOut />;

  const options = saved.map((address) => ({
    id: address.id,
    isDefault: address.isDefault,
    fullName: address.fullName,
    type: address.type,
    lines: [
      `${address.house}, ${address.locality}`,
      ...(address.landmark ? [address.landmark] : []),
      `${address.city}, ${address.state} ${address.pincode}`,
    ],
    phone: address.phone,
  }));

  // The same sums placeOrder uses: cash on delivery, or paid online with the prepaid discount.
  const summary = (pricing: CartPricing): CheckoutPricing => ({
    itemCount: pricing.itemCount,
    subtotalPaise: pricing.subtotalPaise,
    discounts: pricing.discounts,
    shippingPaise: cart.shippingPaise,
    totalPaise: pricing.totalPaise + cart.shippingPaise,
    savingPaise: cart.mrpSavingPaise + pricing.discountPaise,
  });

  const items = (
    <ul className="space-y-4">
      {cart.lines
        .filter(({ billableQuantity }) => billableQuantity > 0)
        .map((line) => (
          <li key={line.id} className="flex items-center gap-3">
            <OrderItemPhoto imageId={line.imageId} color={line.color} className="size-16" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm leading-snug font-medium text-[#111]">{line.title}</p>
              <p className="mt-0.5 text-xs text-[#777]">
                Size {line.size} · Qty {line.billableQuantity}
              </p>
            </div>
            <p className="shrink-0 text-sm font-semibold text-[#111] tabular-nums">
              {formatPaise(line.unitPricePaise * line.billableQuantity)}
            </p>
          </li>
        ))}
    </ul>
  );

  return (
    <CheckoutForm
      addresses={options}
      idempotencyKey={randomUUID()}
      codAvailable={settings.codEnabled}
      onlineAvailable={razorpayEnabled()}
      prepaidPercent={settings.offers.prepaidPercent}
      pricing={{ cod: summary(cart.pricing), online: summary(cart.prepaidPricing) }}
      items={items}
    />
  );
}

export default function CheckoutPage() {
  return (
    <main className={`bg-[#f6f4f1] ${poppinsClass}`}>
      <div className="mx-auto w-full max-w-6xl px-4 pt-[7.5rem] pb-16 sm:px-6 lg:px-8 lg:pt-32">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex items-center gap-3">
            <BackButton fallbackHref="/cart" className="h-9 shrink-0 px-3 text-sm" />
            <h1 className="text-xl font-semibold text-[#111] sm:text-2xl">Checkout</h1>
          </div>
          <Steps />
        </div>
        <Suspense fallback={<CheckoutSkeleton />}>
          <Checkout />
        </Suspense>
      </div>
    </main>
  );
}
