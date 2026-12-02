import { ArrowLeft, ShieldCheck, ShoppingBag, Tag, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";

import { BackButton } from "@/components/store/back-button";
import { CartLineControls, CouponForm } from "@/components/store/cart-controls";
import { LoginPrompt } from "@/components/store/login-prompt";
import { ProductPhoto } from "@/components/store/product-photo";
import { RugIllustration, rugPaletteFor } from "@/components/store/rug-illustration";
import { poppinsClass } from "@/lib/fonts/poppins";
import { formatPaise } from "@/lib/format";
import { getCustomerSession } from "@/server/auth/customer-session";
import { getCart } from "@/server/services/cart";

export const metadata: Metadata = {
  title: "Your cart | Ganga Handmade Export",
  robots: { index: false, follow: false },
};

const cardClass = "rounded-xl border border-[#ebe6df] bg-white";
const cardHeadingClass = "text-sm font-semibold tracking-wide text-[#777] uppercase";
const checkoutButtonClass =
  "flex h-12 items-center justify-center rounded-lg bg-[#111] px-8 text-sm font-semibold tracking-wide text-white uppercase transition-colors hover:bg-[#333]";

function PriceRow({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex justify-between gap-4 ${className}`}>
      <dt>{label}</dt>
      <dd className="whitespace-nowrap tabular-nums">{children}</dd>
    </div>
  );
}

function EmptyCart() {
  return (
    <div className={`${cardClass} flex flex-col items-center px-6 py-14 text-center`}>
      <span className="flex size-16 items-center justify-center rounded-full bg-[#f3f0eb]">
        <ShoppingBag aria-hidden="true" className="size-7 text-[#6b1a1a]" strokeWidth={1.75} />
      </span>
      <h2 className="mt-5 text-lg font-semibold text-[#111]">Your cart is empty</h2>
      <p className="mt-1 max-w-xs text-sm text-[#666]">Add a carpet you love and it will show up here.</p>
      <Link href="/products" className={`${checkoutButtonClass} mt-6 h-11`}>
        Shop carpets
      </Link>
      <Link href="/wishlist" className="mt-3 text-sm font-medium text-[#007185] hover:text-[#c7511f] hover:underline">
        View your wishlist
      </Link>
    </div>
  );
}

function CartSkeleton() {
  const pulse = "animate-pulse rounded-xl bg-[#ebe6df] motion-reduce:animate-none";
  return (
    <div aria-busy="true" aria-label="Loading your cart" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
      <div className={`h-80 ${pulse}`} />
      <div className={`h-80 ${pulse}`} />
    </div>
  );
}

async function Cart() {
  const session = await getCustomerSession();
  if (!session?.user?.id) return <LoginPrompt message="Log in to see your cart." href="/cart" />;

  const { lines, pricing, coupon, canCheckout, shippingPaise, mrpSavingPaise } = await getCart(session.user.id);
  if (lines.length === 0) return <EmptyCart />;

  const pieces = lines.reduce((total, { quantity }) => total + quantity, 0);
  const totalPaise = pricing.totalPaise + shippingPaise;
  // What the shopper saves against the list prices (MRP) plus every offer and coupon.
  const savingPaise = mrpSavingPaise + pricing.discountPaise;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
      <section aria-labelledby="cart-items-heading" className={`${cardClass} self-start`}>
        <h2 id="cart-items-heading" className="border-b border-[#f0ece6] px-4 py-3.5 text-base font-semibold text-[#111] sm:px-6">
          {pieces} {pieces === 1 ? "item" : "items"} in your cart
        </h2>
        <ul className="divide-y divide-[#f0ece6]">
          {lines.map((line) => {
            const linePaise = line.unitPricePaise * line.billableQuantity;
            const lineMrpPaise = line.mrpPaise * line.billableQuantity;
            const off =
              line.mrpPaise > line.unitPricePaise
                ? Math.round(((line.mrpPaise - line.unitPricePaise) / line.mrpPaise) * 100)
                : 0;
            return (
              <li key={line.id} className="flex gap-4 px-4 py-5 sm:gap-5 sm:px-6">
                <Link
                  href={`/products/${line.slug}`}
                  className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#f3f0eb] sm:size-28"
                >
                  {line.imageId ? (
                    <ProductPhoto publicId={line.imageId} alt={line.title} sizes="112px" className="object-cover" />
                  ) : (
                    <RugIllustration palette={rugPaletteFor(line.color)} className="h-5/6" />
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                    <div className="min-w-0">
                      <Link
                        href={`/products/${line.slug}`}
                        className="line-clamp-2 text-[0.95rem] leading-snug font-medium text-[#111] hover:underline sm:text-base"
                      >
                        {line.title}
                      </Link>
                      <p className="mt-1 text-sm text-[#666]">
                        Colour: <span className="capitalize">{line.color}</span> · Size: {line.size}
                      </p>
                    </div>
                    {line.available ? (
                      <div className="shrink-0 sm:text-right">
                        <p className="flex flex-wrap items-baseline gap-x-2 sm:justify-end">
                          <span className="text-base font-semibold text-[#111] tabular-nums">{formatPaise(linePaise)}</span>
                          {off > 0 && (
                            <>
                              <s className="text-sm text-[#999] tabular-nums">{formatPaise(lineMrpPaise)}</s>
                              <span className="text-sm font-semibold text-[#18733c]">{off}% off</span>
                            </>
                          )}
                        </p>
                        {line.billableQuantity > 1 && (
                          <p className="text-xs text-[#777]">{formatPaise(line.unitPricePaise)} each</p>
                        )}
                      </div>
                    ) : (
                      <p className="shrink-0 text-sm font-medium text-[#b3261e]">Unavailable</p>
                    )}
                  </div>
                  {!line.available && (
                    <p className="mt-1.5 text-sm text-[#b3261e]">This item is no longer available. Remove it to continue.</p>
                  )}
                  {line.available && line.quantity > line.stock && (
                    <p className="mt-1.5 text-sm text-[#b3261e]">Only {line.stock} available. The rest will not be billed.</p>
                  )}
                  <CartLineControls
                    itemId={line.id}
                    productId={line.productId}
                    title={line.title}
                    quantity={line.quantity}
                    stock={line.stock}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        <div className="border-t border-[#f0ece6] px-4 py-3.5 sm:px-6">
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#007185] hover:text-[#c7511f] hover:underline"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Continue shopping
          </Link>
        </div>
      </section>

      <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
        <section aria-labelledby="coupon-heading" className={`${cardClass} p-4 sm:p-5`}>
          <h2 id="coupon-heading" className={cardHeadingClass}>
            Coupons
          </h2>
          <div className="mt-3">
            <CouponForm appliedCode={coupon?.code ?? null} />
          </div>
          {coupon?.error && (
            <p role="alert" className="mt-2 text-sm text-[#b3261e]">
              {coupon.error}
            </p>
          )}
        </section>

        {pricing.nextOffer && (
          <p className="flex items-start gap-2.5 rounded-xl border border-[#f0e2b6] bg-[#fffbf0] px-4 py-3 text-sm text-[#5c4a1a]">
            <Tag aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#b8860b]" />
            <span>
              <strong className="font-semibold">Save more:</strong> {pricing.nextOffer}
            </span>
          </p>
        )}

        <section id="price-details" aria-labelledby="price-heading" className={`${cardClass} scroll-mt-28`}>
          <h2 id="price-heading" className={`${cardHeadingClass} border-b border-[#f0ece6] px-5 py-3.5`}>
            Price details
          </h2>
          <dl className="space-y-3 px-5 py-4 text-[0.95rem] text-[#333]">
            <PriceRow label={`Price (${pricing.itemCount} ${pricing.itemCount === 1 ? "item" : "items"})`}>
              {formatPaise(pricing.subtotalPaise)}
            </PriceRow>
            {pricing.discounts.map((discount) => (
              <PriceRow key={discount.kind} label={discount.label}>
                <span className="text-[#18733c]">−{formatPaise(discount.paise)}</span>
              </PriceRow>
            ))}
            <PriceRow label="Delivery charges">
              {shippingPaise === 0 ? <span className="text-[#18733c]">Free</span> : formatPaise(shippingPaise)}
            </PriceRow>
            <PriceRow label="Total amount" className="border-t border-dashed border-[#e5dfd6] pt-3.5 text-base font-semibold text-[#111]">
              {formatPaise(totalPaise)}
            </PriceRow>
          </dl>
          {savingPaise > 0 && (
            <p className="mx-5 mb-4 rounded-lg bg-[#eef8f1] px-3.5 py-2.5 text-sm font-medium text-[#18733c]">
              You will save {formatPaise(savingPaise)} on this order
            </p>
          )}
          {pricing.prepaidSavingPaise > 0 && (
            <p className="mx-5 mb-4 flex items-center gap-2 text-sm text-[#18733c]">
              <Wallet aria-hidden="true" className="size-4 shrink-0" />
              Pay online at checkout and save {formatPaise(pricing.prepaidSavingPaise)} more
            </p>
          )}
          {/* On a phone the button is in the bar at the bottom of the screen instead. */}
          <div className="hidden border-t border-[#f0ece6] px-5 py-4 lg:block">
            {canCheckout ? (
              <Link href="/checkout" className={`${checkoutButtonClass} w-full`}>
                Proceed to checkout
              </Link>
            ) : (
              <p className="text-sm text-[#b3261e]">Remove unavailable items to continue.</p>
            )}
          </div>
        </section>

        <p className="flex items-center justify-center gap-2 text-xs text-[#777]">
          <ShieldCheck aria-hidden="true" className="size-4 text-[#18733c]" />
          Safe and secure payments · Prices include taxes
        </p>
      </aside>

      <div
        data-bottom-bar
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e5e5e5] bg-white/95 px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgb(0_0_0/0.06)] backdrop-blur lg:hidden"
      >
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-lg leading-tight font-semibold text-[#111] tabular-nums">{formatPaise(totalPaise)}</p>
            <a href="#price-details" className="text-xs font-medium text-[#007185]">
              View price details
            </a>
          </div>
          {canCheckout ? (
            <Link href="/checkout" className={checkoutButtonClass}>
              Checkout
            </Link>
          ) : (
            <p className="text-right text-sm text-[#b3261e]">Remove unavailable items to continue.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CartPage() {
  return (
    <main className={`bg-[#f6f4f1] ${poppinsClass}`}>
      <div className="mx-auto w-full max-w-6xl px-4 pt-[7.5rem] pb-16 sm:px-6 lg:px-8 lg:pt-32">
        <div className="mb-5 flex items-center gap-3">
          <BackButton fallbackHref="/products" className="h-9 shrink-0 px-3 text-sm" />
          <h1 className="text-xl font-semibold text-[#111] sm:text-2xl">Shopping cart</h1>
        </div>
        <Suspense fallback={<CartSkeleton />}>
          <Cart />
        </Suspense>
      </div>
    </main>
  );
}
