import { Star } from "lucide-react";
import Link from "next/link";

import { poppinsClass } from "@/lib/fonts/poppins";
import { formatPaise } from "@/lib/format";

import { ProductPhoto } from "./product-photo";
import { RugIllustration, rugPaletteFor } from "./rug-illustration";

type ProductCardData = {
  title: string;
  slug: string;
  color: string;
  category: string;
  priceFromPaise: number | null;
  mrpFromPaise?: number | null;
  stock?: number;
  primaryImageId: string | null;
  /** Average of the approved reviews, and how many there are. No reviews means no stars. */
  rating?: number | null;
  reviewCount?: number;
  isBestseller?: boolean;
  isReadyToDispatch?: boolean;
};

function StarRow({ className }: { className: string }) {
  return (
    <span className="flex w-max gap-0.5">
      {[0, 1, 2, 3, 4].map((item) => (
        <Star key={item} aria-hidden="true" className={`size-3 shrink-0 ${className}`} />
      ))}
    </span>
  );
}

/** Orange stars over grey ones, filled to the rating, so 4.5 shows four and a half, then the count. */
function Rating({ rating, count }: { rating: number; count: number }) {
  const filled = Math.max(0, Math.min(100, (rating / 5) * 100));
  return (
    <span
      role="img"
      aria-label={`Rated ${rating.toFixed(1)} out of 5 from ${count} ${count === 1 ? "review" : "reviews"}`}
      className="mt-1 flex items-center gap-1.5"
    >
      <span className="relative flex w-max">
        <StarRow className="fill-[#d9d9d9] text-[#d9d9d9]" />
        <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${filled}%` }}>
          <StarRow className="fill-[#f5a623] text-[#f5a623]" />
        </span>
      </span>
      <span aria-hidden="true" className="text-xs text-[#777]">
        ({count})
      </span>
    </span>
  );
}

/**
 * A product in a grid or row, like a shop app: the photo, a small label (Bestseller, Ready to ship),
 * the category, the name, the rating, and the price with the list price struck through and the saving.
 *
 * `headingAs` is the level of the product name. On a row under a section heading it is the default
 * h3; on a page where the cards come straight after the page title (the products page) it is h2,
 * so the headings never skip a level.
 */
export function ProductCard({
  product,
  headingAs: Heading = "h3",
  priority = false,
}: {
  product: ProductCardData;
  headingAs?: "h2" | "h3";
  /** For the first cards of a page, which are on screen when it opens: their photo is not lazy-loaded. */
  priority?: boolean;
}) {
  const { priceFromPaise: price, mrpFromPaise: mrp, rating, reviewCount = 0 } = product;
  const discount = price !== null && mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  const soldOut = product.stock === 0;
  const label = soldOut
    ? null
    : product.isBestseller
      ? { text: "Bestseller", className: "bg-[#fdf1d6] text-[#8a5a00]" }
      : product.isReadyToDispatch
        ? { text: "Ready to ship", className: "bg-[#e8f5ec] text-[#18733c]" }
        : null;

  return (
    // prefetch: the product page is cached, so loading it before the click is cheap and makes it open instantly.
    <Link href={`/products/${product.slug}`} prefetch className={`group block ${poppinsClass}`}>
      <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg bg-[#f3f0eb]">
        {product.primaryImageId ? (
          <ProductPhoto
            publicId={product.primaryImageId}
            alt={product.title}
            sizes="(min-width: 1024px) 25vw, 50vw"
            priority={priority}
            className={`object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none ${soldOut ? "opacity-60" : ""}`}
          />
        ) : (
          <RugIllustration
            palette={rugPaletteFor(product.color)}
            medallion={product.category === "Hand Knotted"}
            priority={priority}
            className="w-2/3 drop-shadow-lg transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
          />
        )}
        {label && (
          <span className={`absolute top-2 left-2 rounded px-2 py-0.5 text-[0.68rem] font-semibold ${label.className}`}>
            {label.text}
          </span>
        )}
        {soldOut && (
          <span className="absolute inset-x-0 bottom-0 bg-white/90 py-1.5 text-center text-xs font-semibold tracking-wide text-[#555] uppercase">
            Out of stock
          </span>
        )}
      </div>
      <div className="mt-2.5">
        {product.category && (
          <p className="truncate text-[0.68rem] font-semibold tracking-wide text-[#888] uppercase">{product.category}</p>
        )}
        <Heading className="mt-0.5 line-clamp-2 text-sm leading-snug font-medium text-[#111] group-hover:underline sm:text-[0.95rem]">
          {product.title}
        </Heading>
        {rating && reviewCount > 0 ? <Rating rating={rating} count={reviewCount} /> : null}
        {price !== null && (
          <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-[0.95rem] font-semibold text-[#111] tabular-nums">{formatPaise(price)}</span>
            {discount > 0 && mrp ? (
              <>
                <s className="text-xs text-[#999] tabular-nums">{formatPaise(mrp)}</s>
                <span className="text-xs font-semibold text-[#18733c]">{discount}% off</span>
              </>
            ) : null}
          </p>
        )}
      </div>
    </Link>
  );
}
