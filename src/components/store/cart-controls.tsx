"use client";

import { Check, Heart, Minus, Plus, Tag, Trash2 } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";

import {
  addToWishlist,
  applyCoupon,
  type CartResult,
  removeCartItem,
  removeCoupon,
  updateCartQuantity,
} from "@/server/actions/cart";

import { useAuth } from "./auth-provider";

const stepButtonClass =
  "flex h-full w-9 items-center justify-center transition-colors hover:bg-[#f5f5f5] disabled:opacity-40 disabled:hover:bg-transparent";
const textActionClass =
  "flex items-center gap-1.5 text-sm font-medium text-[#555] transition-colors disabled:opacity-50";

/** Quantity, Move to wishlist and Remove under one cart line, like a shop app. */
export function CartLineControls({
  itemId,
  productId,
  title,
  quantity,
  stock,
}: {
  itemId: number;
  productId: number;
  title: string;
  quantity: number;
  stock: number;
}) {
  const { refreshCustomerState } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(task: () => Promise<CartResult>) {
    setError(null);
    startTransition(async () => {
      const result = await task();
      if (!result.ok) setError(result.error);
      await refreshCustomerState();
    });
  }

  function moveToWishlist() {
    setError(null);
    startTransition(async () => {
      const saved = await addToWishlist(productId);
      if (!saved.ok) {
        setError(saved.error ?? "Could not save it to your wishlist. Try again.");
        return;
      }
      const removed = await removeCartItem(itemId);
      if (!removed.ok) setError(removed.error);
      await refreshCustomerState();
    });
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
        <div
          aria-busy={pending}
          className={`flex h-9 items-center overflow-hidden rounded-lg border border-[#ddd] bg-white transition-opacity ${pending ? "opacity-60" : ""}`}
        >
          <button
            type="button"
            aria-label={`Decrease quantity of ${title}`}
            disabled={pending || quantity <= 1}
            onClick={() => run(() => updateCartQuantity(itemId, quantity - 1))}
            className={stepButtonClass}
          >
            <Minus className="size-4" />
          </button>
          <span aria-live="polite" className="w-8 text-center text-sm font-medium text-[#111] tabular-nums">
            {quantity}
          </span>
          <button
            type="button"
            aria-label={`Increase quantity of ${title}`}
            disabled={pending || quantity >= Math.min(stock, 50)}
            onClick={() => run(() => updateCartQuantity(itemId, quantity + 1))}
            className={stepButtonClass}
          >
            <Plus className="size-4" />
          </button>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={moveToWishlist}
          className={`${textActionClass} hover:text-[#111]`}
        >
          <Heart aria-hidden="true" className="size-4" />
          Move to wishlist
        </button>
        <button
          type="button"
          aria-label={`Remove ${title}`}
          disabled={pending}
          onClick={() => run(() => removeCartItem(itemId))}
          className={`${textActionClass} hover:text-[#b3261e]`}
        >
          <Trash2 aria-hidden="true" className="size-4" />
          Remove
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-[#b3261e]">
          {error}
        </p>
      )}
    </div>
  );
}

export function CouponForm({ appliedCode }: { appliedCode: string | null }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "");
    setError(null);
    startTransition(async () => {
      const result = await applyCoupon(code);
      if (!result.ok) setError(result.error ?? "That coupon code is not valid.");
    });
  }

  if (appliedCode) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-[#18733c]/50 bg-[#eef8f1] px-3.5 py-2.5 text-sm">
        <span className="flex min-w-0 items-center gap-2 text-[#18733c]">
          <Check aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">
            <strong className="font-semibold tracking-wide">{appliedCode}</strong> applied
          </span>
        </span>
        <button
          type="button"
          disabled={pending}
          onClick={() => startTransition(() => removeCoupon())}
          className="shrink-0 font-medium text-[#b3261e] hover:underline disabled:opacity-50"
        >
          Remove
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex h-11 items-center overflow-hidden rounded-lg border border-[#ddd] bg-white focus-within:border-[#111]">
        <Tag aria-hidden="true" className="ml-3 size-4 shrink-0 text-[#888]" />
        <input
          name="code"
          required
          maxLength={40}
          autoComplete="off"
          aria-label="Coupon code"
          placeholder="Enter coupon code"
          className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-sm text-[#111] uppercase outline-none placeholder:text-[#999] placeholder:normal-case"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-full px-4 text-sm font-semibold text-[#007185] transition-colors hover:text-[#c7511f] disabled:opacity-50"
        >
          {pending ? "Applying..." : "Apply"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-[#b3261e]">
          {error}
        </p>
      )}
    </form>
  );
}
