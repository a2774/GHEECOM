"use client";

import { Banknote, CreditCard, Plus, ShieldCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useState, useTransition } from "react";

import { formatPaise } from "@/lib/format";
import {
  confirmRazorpayPayment,
  placeOrderAction,
  reportPaymentDismissed,
} from "@/server/actions/checkout";
import type { DiscountLine } from "@/server/services/pricing";

import { AddressForm } from "./address-form";
import { useAuth } from "./auth-provider";

type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  order_id: string;
  handler: (response: RazorpayResponse) => void;
  modal: { ondismiss: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

function loadRazorpay() {
  return new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.append(script);
  });
}

export type CheckoutAddress = {
  id: number;
  isDefault: boolean;
  fullName: string;
  type: "home" | "work";
  /** The address itself, one line each (house and area, landmark, city and PIN). */
  lines: string[];
  phone: string;
};

/** What the order costs with one payment method, worked out on the server. */
export type CheckoutPricing = {
  itemCount: number;
  subtotalPaise: number;
  discounts: DiscountLine[];
  shippingPaise: number;
  /** Including delivery. */
  totalPaise: number;
  /** Saved against the list prices (MRP) plus every offer and coupon. */
  savingPaise: number;
};

type Method = "cod" | "razorpay";

const cardClass = "rounded-xl border border-[#ebe6df] bg-white";
const cardHeadingClass = "text-sm font-semibold tracking-wide text-[#777] uppercase";
const optionClass = "flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors";
const selectedOptionClass = "border-[#111] bg-[#faf7f2] ring-1 ring-[#111]";
const idleOptionClass = "border-[#e5dfd6] hover:border-[#bbb]";
const placeButtonClass =
  "flex h-12 items-center justify-center rounded-lg bg-[#111] px-6 text-sm font-semibold tracking-wide text-white uppercase transition-colors hover:bg-[#333] disabled:cursor-not-allowed disabled:opacity-50";

function StepHeading({ step, title }: { step: number; title: string }) {
  return (
    <h2 className="flex items-center gap-3 border-b border-[#f0ece6] px-4 py-3.5 text-base font-semibold text-[#111] sm:px-6">
      <span className="flex size-6 items-center justify-center rounded-full bg-[#111] text-xs font-semibold text-white">
        {step}
      </span>
      {title}
    </h2>
  );
}

function PaymentOption({
  checked,
  onSelect,
  icon: Icon,
  title,
  note,
  highlightNote = false,
  amountPaise,
}: {
  checked: boolean;
  onSelect: () => void;
  icon: LucideIcon;
  title: string;
  note: string;
  highlightNote?: boolean;
  amountPaise: number;
}) {
  return (
    <label className={`${optionClass} items-center ${checked ? selectedOptionClass : idleOptionClass}`}>
      <input type="radio" name="payment" checked={checked} onChange={onSelect} className="size-4 shrink-0 accent-[#111]" />
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f3f0eb]">
        <Icon aria-hidden="true" className="size-[1.1rem] text-[#6b1a1a]" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.95rem] font-medium text-[#111]">{title}</span>
        <span className={`block text-xs ${highlightNote ? "font-medium text-[#18733c]" : "text-[#666]"}`}>{note}</span>
      </span>
      <span className="shrink-0 text-sm font-semibold text-[#111] tabular-nums">{formatPaise(amountPaise)}</span>
    </label>
  );
}

/**
 * The whole checkout, like a shop app: 1. the delivery address, 2. the payment method, and beside them
 * the order summary and price details for the method chosen, with the Place order button. On a phone
 * the total and the button sit in a bar at the bottom of the screen.
 */
export function CheckoutForm({
  addresses,
  idempotencyKey,
  codAvailable,
  onlineAvailable,
  prepaidPercent,
  pricing,
  items,
}: {
  addresses: CheckoutAddress[];
  idempotencyKey: string;
  codAvailable: boolean;
  onlineAvailable: boolean;
  prepaidPercent: number;
  pricing: { cod: CheckoutPricing; online: CheckoutPricing };
  /** The products being ordered, drawn on the server. */
  items: ReactNode;
}) {
  const router = useRouter();
  const { refreshCustomerState } = useAuth();
  const [addressId, setAddressId] = useState<number | null>(null);
  const [method, setMethod] = useState<Method>(codAvailable ? "cod" : "razorpay");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selectedAddress = addressId ?? addresses.find(({ isDefault }) => isDefault)?.id ?? addresses[0]?.id;
  const price = method === "cod" ? pricing.cod : pricing.online;
  const onlineSavesPaise = pricing.cod.totalPaise - pricing.online.totalPaise;

  function finish(orderNumber: string) {
    void refreshCustomerState();
    router.push(`/account/orders/${orderNumber}`);
  }

  function placeOrder() {
    if (!selectedAddress) {
      setError("Add a delivery address first.");
      return;
    }
    setError(null);
    startTransition(async () => {
      let result: Awaited<ReturnType<typeof placeOrderAction>>;
      try {
        result = await placeOrderAction({ addressId: selectedAddress, method, idempotencyKey });
      } catch {
        // The request itself failed (connection lost, or the server was restarted while the page was open).
        setError("We could not reach the server, so no order was placed. Reload the page and try again.");
        return;
      }
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (!result.razorpay) {
        finish(result.orderNumber);
        return;
      }

      const { orderId, amountPaise } = result.razorpay;
      if (!(await loadRazorpay()) || !window.Razorpay) {
        setError("Could not open the payment window. Check your connection and try again.");
        return;
      }
      new window.Razorpay({
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "",
        amount: amountPaise,
        currency: "INR",
        name: "Ganga Handmade Export",
        order_id: orderId,
        handler: (response) => {
          void confirmRazorpayPayment({
            orderId: response.razorpay_order_id,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          }).then((confirmation) => {
            if (confirmation.ok) finish(result.orderNumber);
            else setError(confirmation.error);
          });
        },
        modal: {
          ondismiss: () => {
            void reportPaymentDismissed(orderId).then(() => {
              setError("Payment was cancelled. Your cart is safe.");
              router.refresh();
            });
          },
        },
      }).open();
    });
  }

  const buttonLabel = pending
    ? "Placing your order..."
    : method === "cod"
      ? `Place order · ${formatPaise(price.totalPaise)}`
      : `Pay ${formatPaise(price.totalPaise)}`;

  const errorMessage = error && (
    <p role="alert" className="text-sm text-[#b3261e]">
      {error}
    </p>
  );

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
      <div className="space-y-5">
        <section aria-label="Delivery address" className={cardClass}>
          <StepHeading step={1} title="Delivery address" />
          <div className="space-y-3 p-4 sm:p-6">
            {addresses.length === 0 ? (
              <p className="text-sm text-[#666]">Add the address the carpet should go to.</p>
            ) : (
              <div role="radiogroup" aria-label="Choose a delivery address" className="space-y-3">
                {addresses.map((address) => {
                  const checked = selectedAddress === address.id;
                  return (
                    <label
                      key={address.id}
                      className={`${optionClass} items-start ${checked ? selectedOptionClass : idleOptionClass}`}
                    >
                      <input
                        type="radio"
                        name="address"
                        checked={checked}
                        onChange={() => setAddressId(address.id)}
                        className="mt-1 size-4 shrink-0 accent-[#111]"
                      />
                      <span className="min-w-0 text-sm leading-relaxed text-[#444]">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-[0.95rem] font-semibold text-[#111]">{address.fullName}</span>
                          <span className="rounded bg-[#f0ece6] px-1.5 py-0.5 text-[0.65rem] font-semibold tracking-wide text-[#555] uppercase">
                            {address.type}
                          </span>
                          {address.isDefault && <span className="text-xs text-[#777]">Default</span>}
                        </span>
                        {address.lines.map((line) => (
                          <span key={line} className="block">
                            {line}
                          </span>
                        ))}
                        <span className="mt-1 block">
                          Phone: <span className="font-medium text-[#111]">{address.phone}</span>
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            <details open={addresses.length === 0} className="group rounded-lg border border-dashed border-[#cfc6b8]">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-[#007185] [&::-webkit-details-marker]:hidden">
                <Plus aria-hidden="true" className="size-4 transition-transform group-open:rotate-45" />
                Add a new address
              </summary>
              <div className="border-t border-dashed border-[#cfc6b8] p-4">
                <AddressForm />
              </div>
            </details>
          </div>
        </section>

        <section aria-label="Payment method" className={cardClass}>
          <StepHeading step={2} title="Payment method" />
          <div role="radiogroup" aria-label="Choose how to pay" className="space-y-3 p-4 sm:p-6">
            {codAvailable && (
              <PaymentOption
                checked={method === "cod"}
                onSelect={() => setMethod("cod")}
                icon={Banknote}
                title="Cash on delivery"
                note="Pay when your carpet arrives"
                amountPaise={pricing.cod.totalPaise}
              />
            )}
            {onlineAvailable ? (
              <PaymentOption
                checked={method === "razorpay"}
                onSelect={() => setMethod("razorpay")}
                icon={CreditCard}
                title="UPI, cards or net banking"
                note={
                  prepaidPercent > 0 && onlineSavesPaise > 0
                    ? `Extra ${prepaidPercent}% off, you save ${formatPaise(onlineSavesPaise)} more`
                    : "Pay securely through Razorpay"
                }
                highlightNote={prepaidPercent > 0 && onlineSavesPaise > 0}
                amountPaise={pricing.online.totalPaise}
              />
            ) : (
              <div className={`${optionClass} cursor-default items-center border-[#eee] bg-[#faf9f7] opacity-70`}>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f0ece6]">
                  <CreditCard aria-hidden="true" className="size-[1.1rem] text-[#999]" strokeWidth={1.75} />
                </span>
                <span>
                  <span className="block text-[0.95rem] font-medium text-[#777]">UPI, cards or net banking</span>
                  <span className="block text-xs text-[#999]">Online payment is coming soon</span>
                </span>
              </div>
            )}
          </div>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
        <section aria-labelledby="summary-heading" className={cardClass}>
          <div className="flex items-center justify-between border-b border-[#f0ece6] px-5 py-3.5">
            <h2 id="summary-heading" className={cardHeadingClass}>
              Order summary
            </h2>
            <Link href="/cart" className="text-sm font-medium text-[#007185] hover:text-[#c7511f] hover:underline">
              Edit cart
            </Link>
          </div>
          <div className="px-5 py-4">{items}</div>
        </section>

        <section id="price-details" aria-labelledby="price-heading" className={`${cardClass} scroll-mt-28`}>
          <h2 id="price-heading" className={`${cardHeadingClass} border-b border-[#f0ece6] px-5 py-3.5`}>
            Price details
          </h2>
          <dl className="space-y-3 px-5 py-4 text-[0.95rem] text-[#333]">
            <div className="flex justify-between gap-4">
              <dt>
                Price ({price.itemCount} {price.itemCount === 1 ? "item" : "items"})
              </dt>
              <dd className="whitespace-nowrap tabular-nums">{formatPaise(price.subtotalPaise)}</dd>
            </div>
            {price.discounts.map((discount) => (
              <div key={discount.kind} className="flex justify-between gap-4">
                <dt>{discount.label}</dt>
                <dd className="whitespace-nowrap text-[#18733c] tabular-nums">−{formatPaise(discount.paise)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4">
              <dt>Delivery charges</dt>
              <dd className="whitespace-nowrap tabular-nums">
                {price.shippingPaise === 0 ? <span className="text-[#18733c]">Free</span> : formatPaise(price.shippingPaise)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-dashed border-[#e5dfd6] pt-3.5 text-base font-semibold text-[#111]">
              <dt>Total amount</dt>
              <dd className="whitespace-nowrap tabular-nums">{formatPaise(price.totalPaise)}</dd>
            </div>
          </dl>
          {price.savingPaise > 0 && (
            <p className="mx-5 mb-4 rounded-lg bg-[#eef8f1] px-3.5 py-2.5 text-sm font-medium text-[#18733c]">
              You will save {formatPaise(price.savingPaise)} on this order
            </p>
          )}
          {/* On a phone the button is in the bar at the bottom of the screen instead. */}
          <div className="hidden space-y-3 border-t border-[#f0ece6] px-5 py-4 lg:block">
            {errorMessage}
            <button
              type="button"
              disabled={pending || !selectedAddress}
              onClick={placeOrder}
              className={`${placeButtonClass} w-full`}
            >
              {buttonLabel}
            </button>
            {!selectedAddress && <p className="text-xs text-[#777]">Add a delivery address to place the order.</p>}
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
        {error && <div className="mb-2">{errorMessage}</div>}
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-lg leading-tight font-semibold text-[#111] tabular-nums">{formatPaise(price.totalPaise)}</p>
            <a href="#price-details" className="text-xs font-medium text-[#007185]">
              View price details
            </a>
          </div>
          <button type="button" disabled={pending || !selectedAddress} onClick={placeOrder} className={placeButtonClass}>
            {pending ? "Placing..." : method === "cod" ? "Place order" : "Pay now"}
          </button>
        </div>
      </div>
    </div>
  );
}
