"use client";

import { Heart, ShoppingBag } from "lucide-react";
import Link from "next/link";

import { headerIconClass, headerIconLabelClass } from "./account-button";
import { useAuth } from "./auth-provider";

export function HeaderLinks() {
  const { cartCount, requireLogin } = useAuth();

  return (
    <>
      <button
        type="button"
        aria-label="Wishlist"
        onClick={() => void requireLogin({ type: "navigate", href: "/wishlist" })}
        className={`${headerIconClass} max-sm:hidden`}
      >
        <Heart aria-hidden="true" className="size-5" strokeWidth={1.75} />
        <span className={headerIconLabelClass}>Wishlist</span>
      </button>
      <Link href="/cart" aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`} className={headerIconClass}>
        <span className="relative">
          <ShoppingBag aria-hidden="true" className="size-5" strokeWidth={1.75} />
          {cartCount > 0 && (
            <span className="absolute -top-2 -right-2.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#6b1a1a] px-1 text-[0.65rem] leading-none font-semibold text-white ring-2 ring-white">
              {cartCount > 99 ? "99+" : cartCount}
            </span>
          )}
        </span>
        <span className={headerIconLabelClass}>Cart</span>
      </Link>
    </>
  );
}
