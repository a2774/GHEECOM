"use client";

import { Heart, Minus, Plus, Star, Wallet } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { colourSwatch } from "@/lib/colour-swatch";
import { formatPaise } from "@/lib/format";
import { removeFromWishlist } from "@/server/actions/cart";
import type { ProductDetail } from "@/server/services/products";
import type { ProductTabsText } from "@/server/services/settings";

import { useAuth } from "./auth-provider";
import { AvailableOffers, type OfferCard } from "./available-offers";
import { DeliveryTimeline } from "./delivery-timeline";
import { ProductGallery } from "./product-gallery";
import { RugIllustration, rugPaletteFor } from "./rug-illustration";
import { StockAlertForm } from "./stock-alert-form";
import { TrustBadges } from "./trust-badges";

export type PurchaseInfo = {
  /** Coupons first, then the automatic offers. */
  offers: OfferCard[];
  /** Extra discount for paying online; 0 hides the line under the buttons. */
  prepaidPercent: number;
  readyDispatchDays: number;
  madeToOrderDays: number;
  transitDays: number;
  codEnabled: boolean;
  shippingPaise: number;
  /** Admin text for the Shipping, Return Policies and care sections. */
  tabs: ProductTabsText;
  /** Admin brand name, or the site name when blank. */
  brandName: string;
};

const galleryViews = ["Full carpet", "Close up", "In a room"] as const;

// The last day of a sale ("10 Dec"); a sale ends at midnight in India after that day.
const saleLastDay = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
type GalleryView = (typeof galleryViews)[number];

const optionClass =
  "relative flex h-10 items-center gap-2 rounded-lg border border-[#ddd] bg-white px-3.5 text-[0.92rem] text-[#444] capitalize transition-colors after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] hover:border-[#111] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[#ddd] aria-pressed:border-[#111] aria-pressed:font-medium aria-pressed:text-[#111] aria-pressed:ring-1 aria-pressed:ring-[#111]";
const addToCartClass =
  "h-12 rounded-lg border-[#111] bg-white text-sm font-semibold tracking-wide text-[#111] uppercase hover:bg-[#f5f5f5]";
const buyNowClass = "h-12 rounded-lg bg-[#111] text-sm font-semibold tracking-wide text-white uppercase hover:bg-[#333]";

function GalleryImage({
  view,
  color,
  medallion,
  sizes,
}: {
  view: GalleryView;
  color: string;
  medallion: boolean;
  sizes: string;
}) {
  if (view === "In a room") {
    return (
      <Image
        src="/images/hero-living-room.jpg"
        alt="Carpet styled in a living room"
        fill
        sizes={sizes}
        className="object-cover"
      />
    );
  }
  return (
    <div className="flex size-full items-center justify-center">
      <RugIllustration
        palette={rugPaletteFor(color)}
        medallion={medallion}
        viewBox={view === "Close up" ? "110 230 380 380" : undefined}
        className={view === "Close up" ? "size-full" : "h-5/6 drop-shadow-xl"}
      />
    </div>
  );
}

/** Five small stars filled to the rating, so 4.5 shows four and a half. */
function RatingStars({ rating }: { rating: number }) {
  return (
    <span aria-hidden="true" className="flex gap-0.5 text-[#f5a623]">
      {[1, 2, 3, 4, 5].map((value) => (
        <Star key={value} className={`size-3.5 ${rating >= value - 0.25 ? "fill-current" : "text-[#d9d9d9]"}`} />
      ))}
    </span>
  );
}

/**
 * The top of a product page: the photos on the left and, on the right, everything needed to buy, in the
 * order shoppers expect from a shop app: name and rating, price and saving, colour and size, quantity,
 * Add to cart and Buy now, the store's promises, offers, delivery dates and the key details.
 *
 * On a phone, Add to cart and Buy now also sit in a bar at the bottom of the screen whenever the
 * buttons in the page are scrolled out of view, so they are always one tap away.
 */
export function ProductExperience({ product, purchase }: { product: ProductDetail; purchase: PurchaseInfo }) {
  const { requireLogin, wishlistIds, refreshCustomerState } = useAuth();
  const colors = [...new Set(product.variants.map(({ color }) => color))];
  const sizes = [...new Set(product.variants.map(({ size }) => size))];
  const medallion = product.category === "Hand Knotted";

  const [color, setColor] = useState(colors[0]);
  const [size, setSize] = useState(sizes[0]);
  const [view, setView] = useState<GalleryView>("Full carpet");
  const [quantity, setQuantity] = useState(1);
  const [pending, startTransition] = useTransition();
  const wishlisted = wishlistIds.includes(product.id);

  // The bottom bar on phones shows only while the buttons in the page are out of view.
  const buyButtons = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);
  useEffect(() => {
    const target = buyButtons.current;
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => setShowBar(!entry.isIntersecting));
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  const variant = product.variants.find(
    (candidate) => candidate.color === color && candidate.size === size,
  );
  const soldOut = !variant || variant.stock === 0;
  const discount =
    variant && variant.mrpPaise > variant.pricePaise
      ? Math.round(((variant.mrpPaise - variant.pricePaise) / variant.mrpPaise) * 100)
      : 0;
  const sizesForColor = new Set(
    product.variants.filter((candidate) => candidate.color === color).map(({ size }) => size),
  );

  // The short facts shoppers compare first. The full list is in the Description tab below.
  const highlights = [
    { label: "Construction", value: product.category },
    { label: "Material", value: product.material.split(":")[0].trim() },
    { label: "Pile height", value: product.pileHeight },
    { label: "Backing", value: product.backing },
    {
      label: "Dispatch",
      value: product.isReadyToDispatch ? "Ready to ship from stock" : "Made to order for you",
    },
  ].filter((item): item is { label: string; value: string } => Boolean(item.value));

  function selectColor(option: string) {
    const available = product.variants.filter((candidate) => candidate.color === option);
    setColor(option);
    if (!available.some((candidate) => candidate.size === size)) setSize(available[0].size);
    setQuantity(1);
  }

  function handleBuy(then?: string) {
    if (!variant) return;
    startTransition(() =>
      requireLogin({ type: "add-to-cart", variantId: variant.id, quantity, then }),
    );
  }

  function handleWishlist() {
    startTransition(async () => {
      if (!wishlisted) {
        await requireLogin({ type: "add-to-wishlist", productId: product.id });
        return;
      }
      await removeFromWishlist(product.id);
      await refreshCustomerState();
    });
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 pb-12 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12 lg:px-8 lg:pb-16">
      {/* Photos stay in view while the details column scrolls, so no empty space shows under them. */}
      <div className="lg:sticky lg:top-32 lg:self-start">
        {product.images.length > 0 ? (
          <ProductGallery images={product.images} title={product.title} />
        ) : (
          <>
            <div className="relative aspect-[4/3] overflow-hidden bg-muted">
              <GalleryImage view={view} color={color} medallion={medallion} sizes="(min-width: 1024px) 55vw, 100vw" />
            </div>
            <div className="mt-3 grid grid-cols-4 gap-3">
              {galleryViews.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-label={`Show ${option.toLowerCase()}`}
                  aria-pressed={view === option}
                  onClick={() => setView(option)}
                  className="relative aspect-[4/5] overflow-hidden bg-muted outline-offset-0 transition-opacity hover:opacity-80 aria-pressed:outline-1 aria-pressed:outline-[#111]"
                >
                  <GalleryImage view={option} color={color} medallion={medallion} sizes="20vw" />
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="min-w-0">
        {(product.isReadyToDispatch || product.isBestseller) && (
          <p className="mb-2.5 flex flex-wrap items-center gap-2">
            {product.isReadyToDispatch && (
              <span className="rounded-full bg-[#e8f5ec] px-2.5 py-0.5 text-xs font-semibold text-[#18733c]">
                Ready to ship
              </span>
            )}
            {product.isBestseller && (
              <span className="rounded-full bg-[#fdf1d6] px-2.5 py-0.5 text-xs font-semibold text-[#8a5a00]">
                Bestseller
              </span>
            )}
          </p>
        )}

        <div className="flex items-start justify-between gap-4">
          <h1 className="text-[1.4rem] leading-snug font-semibold text-balance text-[#111] sm:text-[1.75rem]">
            {product.title}
          </h1>
          <button
            type="button"
            aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={wishlisted}
            disabled={pending}
            onClick={handleWishlist}
            className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[#e5e5e5] bg-white text-[#111] transition-colors hover:border-[#111] disabled:opacity-60 aria-pressed:border-[#cc0c39] aria-pressed:text-[#cc0c39]"
          >
            <Heart className={`size-5 ${wishlisted ? "fill-current" : ""}`} strokeWidth={1.75} />
          </button>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <Link href="/our-store" className="text-[#007185] hover:text-[#c7511f] hover:underline">
            Brand: {purchase.brandName}
          </Link>
          {product.reviewCount > 0 && (
            <a
              href="#reviews"
              aria-label={`Rated ${product.rating.toFixed(1)} out of 5 from ${product.reviewCount} ${product.reviewCount === 1 ? "review" : "reviews"}`}
              className="flex items-center gap-1.5 text-[#111] hover:underline"
            >
              <RatingStars rating={product.rating} />
              <span className="font-medium">{product.rating.toFixed(1)}</span>
              <span className="text-[#007185]">
                ({product.reviewCount} {product.reviewCount === 1 ? "review" : "reviews"})
              </span>
            </a>
          )}
        </div>

        <div className="mt-4 border-b border-[#eee] pb-5">
          {variant ? (
            <>
              <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[1.9rem] leading-none font-semibold text-[#111] tabular-nums">
                  {formatPaise(variant.pricePaise)}
                </span>
                {discount > 0 && (
                  <>
                    <s className="text-base text-[#888] tabular-nums">{formatPaise(variant.mrpPaise)}</s>
                    <span className="text-base font-semibold text-[#18733c]">{discount}% off</span>
                  </>
                )}
              </p>
              {discount > 0 && (
                <p className="mt-1.5 text-sm font-medium text-[#18733c]">
                  You save {formatPaise(variant.mrpPaise - variant.pricePaise)}
                </p>
              )}
              {product.sale && (
                <div className="mt-2.5">
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="rounded bg-[#cc0c39] px-2 py-0.5 text-xs font-semibold text-white">Sale</span>
                    <span className="font-medium text-[#cc0c39]" suppressHydrationWarning>
                      {product.sale.label} · ends {saleLastDay.format(new Date(new Date(product.sale.endsAt).getTime() - 1000))}
                    </span>
                  </p>
                  {product.sale.terms && <p className="mt-1.5 text-xs leading-relaxed text-[#666]">{product.sale.terms}</p>}
                </div>
              )}
            </>
          ) : (
            <p className="text-2xl font-semibold text-[#111]">Unavailable</p>
          )}
          <p className="mt-1.5 text-sm text-[#666]">
            Inclusive of all taxes ·{" "}
            {purchase.shippingPaise === 0
              ? "Free delivery in India"
              : `Delivery ${formatPaise(purchase.shippingPaise)} per order`}
          </p>
        </div>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold text-[#111]">
            Colour: <span className="font-normal text-[#555] capitalize">{color}</span>
          </legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {colors.map((option) => {
              const swatch = colourSwatch(option);
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={color === option}
                  onClick={() => selectColor(option)}
                  className={optionClass}
                >
                  {swatch && (
                    <span
                      aria-hidden="true"
                      style={{ background: swatch }}
                      className="size-4 rounded-full ring-1 ring-black/15"
                    />
                  )}
                  {option}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold text-[#111]">
            Size: <span className="font-normal text-[#555]">{size}</span>
          </legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {sizes.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={size === option}
                disabled={!sizesForColor.has(option)}
                onClick={() => {
                  setSize(option);
                  setQuantity(1);
                }}
                className={`${optionClass} min-w-14 justify-center`}
              >
                {option}
              </button>
            ))}
          </div>
        </fieldset>

        {soldOut ? (
          <>
            <p
              role="status"
              className="mt-6 flex h-12 items-center justify-center rounded-lg bg-[#ebe8e3] text-sm font-semibold tracking-wide text-[#555] uppercase"
            >
              Currently sold out
            </p>
            {variant && (
              <div className="mt-4">
                <StockAlertForm key={variant.id} variantId={variant.id} label={`${color}, ${size}`} />
              </div>
            )}
          </>
        ) : (
          <>
            <div className="mt-6 flex items-center gap-3">
              <span className="text-sm font-semibold text-[#111]">Quantity</span>
              <div className="flex h-10 items-center rounded-lg border border-[#ddd] bg-white">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity(quantity - 1)}
                  className="flex h-full w-10 items-center justify-center rounded-l-lg transition-colors hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  <Minus className="size-4" />
                </button>
                <span aria-live="polite" aria-label={`Quantity ${quantity}`} className="w-8 text-center text-base tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={quantity >= Math.min(variant.stock, 50)}
                  onClick={() => setQuantity(quantity + 1)}
                  className="flex h-full w-10 items-center justify-center rounded-r-lg transition-colors hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  <Plus className="size-4" />
                </button>
              </div>
              {variant.stock <= 3 && (
                <span className="text-sm font-medium text-[#b3261e]">Only {variant.stock} left</span>
              )}
            </div>

            <div ref={buyButtons} className="mt-4 grid grid-cols-2 gap-3">
              <Button type="button" variant="outline" disabled={pending} onClick={() => handleBuy()} className={addToCartClass}>
                Add to cart
              </Button>
              <Button type="button" disabled={pending} onClick={() => handleBuy("/cart")} className={buyNowClass}>
                Buy now
              </Button>
            </div>

            {purchase.prepaidPercent > 0 && (
              <p className="mt-3 flex items-center gap-2 text-sm text-[#18733c]">
                <Wallet aria-hidden="true" className="size-4 shrink-0" />
                Extra {purchase.prepaidPercent}% off when you pay online at checkout
              </p>
            )}
          </>
        )}

        <TrustBadges freeShipping={purchase.shippingPaise === 0} cashOnDelivery={purchase.codEnabled} />

        <AvailableOffers offers={purchase.offers} />

        <div className="mt-6">
          <DeliveryTimeline
            readyToShip={product.isReadyToDispatch && !soldOut}
            dispatchDays={product.isReadyToDispatch && !soldOut ? purchase.readyDispatchDays : purchase.madeToOrderDays}
            transitDays={purchase.transitDays}
          />
        </div>

        {highlights.length > 0 && (
          <section aria-labelledby="highlights-heading" className="mt-6">
            <h2 id="highlights-heading" className="text-[0.95rem] font-semibold text-[#111]">
              Product highlights
            </h2>
            <dl className="mt-3 divide-y divide-[#f0ece6] rounded-xl border border-[#eee6da] text-[0.9rem]">
              {highlights.map(({ label, value }) => (
                <div key={label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 px-4 py-2.5">
                  <dt className="text-[#777]">{label}</dt>
                  <dd className="line-clamp-2 text-[#222]">{value}</dd>
                </div>
              ))}
            </dl>
            <a href="#product-details" className="mt-2 inline-block text-sm font-medium text-[#007185] hover:text-[#c7511f] hover:underline">
              See all details
            </a>
          </section>
        )}
      </div>

      {!soldOut && (
        <div
          data-bottom-bar
          inert={!showBar}
          className={`fixed inset-x-0 bottom-0 z-30 border-t border-[#e5e5e5] bg-white/95 px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgb(0_0_0/0.06)] backdrop-blur transition-transform duration-200 motion-reduce:transition-none lg:hidden ${
            showBar ? "translate-y-0" : "translate-y-full"
          }`}
        >
          <div className="grid grid-cols-2 gap-2.5">
            <Button type="button" variant="outline" disabled={pending} onClick={() => handleBuy()} className={addToCartClass}>
              Add to cart
            </Button>
            <Button type="button" disabled={pending} onClick={() => handleBuy("/cart")} className={buyNowClass}>
              Buy now
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
