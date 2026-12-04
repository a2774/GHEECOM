"use client";

import { Check, Copy, Tag } from "lucide-react";
import { useState } from "react";

export type OfferCard = {
  title: string;
  detail: string;
  /** Feeds the maroon badge, e.g. 10 → "10% OFF". */
  percent?: number;
  /** Badge text when it is not a percent, e.g. "₹500 OFF". Wins over `percent`. */
  badge?: string;
  /** Coupon code for a code-based offer. Replaces the detail line with "Use code CODE". */
  code?: string;
};

// Amounts ("₹70,000+"), discounts ("10% off") and item counts ("Buy 3") show in green.
const highlightPattern = /(₹[\d,]+\+?|\d+% off|(?<=Buy )\d+)/g;

function Highlighted({ text }: { text: string }) {
  return (
    <>
      {text.split(highlightPattern).map((part, index) =>
        index % 2 === 1 ? (
          <strong key={index} className="font-semibold text-[#18733c]">
            {part}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  );
}

function CouponCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked; the code stays visible to type by hand.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? `Copied ${code}` : `Copy code ${code}`}
      className="inline-flex items-center gap-1.5 rounded-[4px] border border-dashed border-[#b8a06a] bg-[#fffaf0] px-1.5 py-0.5 text-xs font-semibold tracking-wider text-[#2b2622] transition-colors hover:bg-[#fdf1d6]"
    >
      {code}
      {copied ? <Check className="size-3 text-[#18733c]" /> : <Copy className="size-3 text-[#8a7a5c]" />}
    </button>
  );
}

/** How many offers show before "View more offers". */
const shownAtFirst = 3;

/**
 * The offers as a short list, like a shop app: the first few show, the rest open with one tap.
 * Nothing scrolls sideways, so no offer is ever cut off at the edge.
 */
export function AvailableOffers({ offers }: { offers: OfferCard[] }) {
  const [expanded, setExpanded] = useState(false);
  if (offers.length === 0) return null;

  const hiddenCount = offers.length - shownAtFirst;
  const visible = expanded ? offers : offers.slice(0, shownAtFirst);

  return (
    <section aria-labelledby="offers-heading" className="mt-6 rounded-xl border border-[#ece4d4] bg-[#fffbf3] p-4">
      <h2 id="offers-heading" className="flex items-center gap-2 text-[0.95rem] font-semibold text-[#111]">
        <Tag aria-hidden="true" className="size-4 text-[#18733c]" strokeWidth={2} />
        Available offers
      </h2>

      <ul className="mt-3 space-y-3">
        {visible.map((offer) => (
          <li key={offer.title} className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[0.92rem] leading-snug text-[#2b2622]">
                <Highlighted text={offer.title} />
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[0.8rem] text-[#7a7064]">
                {offer.code ? (
                  <>
                    Use code <CouponCode code={offer.code} />
                  </>
                ) : (
                  offer.detail
                )}
              </p>
            </div>
            <span className="shrink-0 rounded-[4px] bg-[#6b1a1a] px-2 py-1 text-[0.7rem] font-semibold whitespace-nowrap text-white">
              {offer.badge ?? `${offer.percent ?? 0}% OFF`}
            </span>
          </li>
        ))}
      </ul>

      {hiddenCount > 0 && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="mt-3 text-sm font-medium text-[#007185] hover:text-[#c7511f] hover:underline"
        >
          {expanded ? "Show fewer offers" : `View ${hiddenCount} more ${hiddenCount === 1 ? "offer" : "offers"}`}
        </button>
      )}
    </section>
  );
}
