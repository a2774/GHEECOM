"use client";

import { Check, Loader2, Plus, Trash2 } from "lucide-react";
import { type ReactNode, useActionState, useState } from "react";

import { type MarketingSaveState, saveMarketing } from "@/server/actions/admin-marketing";
import { type OfferSettings, offerHeadlines } from "@/server/services/pricing";

type CouponCard = { title: string; detail: string; badge: string; code: string };

const maxTiers = 5;
const fieldClass =
  "h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#2f6f57] focus:ring-4 focus:ring-[#2f6f57]/10";
const inputClass = `${fieldClass} w-full`;
// Number boxes keep their own width (w-20, w-24 …), so no w-full here.
const smallInput = `${fieldClass} shrink-0 px-2 text-center tabular-nums`;

/** A number typed in a box, or 0 while the box is empty or not a number. */
const num = (value: string) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

function Card({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
      <h2 className="text-[15px] font-semibold text-gray-950">{title}</h2>
      <p className="mt-1 text-sm text-gray-500">{hint}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function AddButton({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-400 disabled:hover:bg-transparent"
    >
      <Plus aria-hidden="true" className="size-4" />
      {children}
    </button>
  );
}

function RemoveButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600"
    >
      <Trash2 aria-hidden="true" className="size-4" />
    </button>
  );
}

/**
 * The automatic offers and the announcement, edited in place with a live preview of what shoppers see:
 * the strip at the top of the store and the offer cards on every product page.
 */
export function MarketingOffersForm({
  initialOffers,
  initialAnnouncement,
  liveCoupons,
}: {
  initialOffers: OfferSettings;
  initialAnnouncement: string;
  /** Live coupons, already shown on the store; listed in the preview so it matches the store. */
  liveCoupons: CouponCard[];
}) {
  const [state, action, pending] = useActionState<MarketingSaveState, FormData>(saveMarketing, null);
  const [announcement, setAnnouncement] = useState(initialAnnouncement);
  const [bundles, setBundles] = useState(
    initialOffers.bundleTiers.map(({ minItems, percent }) => ({ items: String(minItems), percent: String(percent) })),
  );
  const [values, setValues] = useState(
    initialOffers.valueTiers.map(({ minPaise, percent }) => ({ rupees: String(minPaise / 100), percent: String(percent) })),
  );
  const [prepaid, setPrepaid] = useState(String(initialOffers.prepaidPercent));
  const [cap, setCap] = useState(String(initialOffers.maxDiscountPercent));

  const offers: OfferSettings = {
    bundleTiers: bundles.map(({ items, percent }) => ({ minItems: Math.round(num(items)), percent: num(percent) })),
    valueTiers: values.map(({ rupees, percent }) => ({ minPaise: Math.round(num(rupees) * 100), percent: num(percent) })),
    prepaidPercent: num(prepaid),
    maxDiscountPercent: num(cap),
  };
  const headlines = offerHeadlines(offers);
  const strip = [
    ...(announcement.trim() ? [announcement.trim()] : []),
    // The strip shows the three newest coupons, like the store.
    ...liveCoupons.slice(0, 3).map(({ title, code }) => `${title} with code ${code}`),
    ...headlines.map(({ title }) => title),
  ];
  const cards = [...liveCoupons.map(({ title, detail, badge }) => ({ title, detail, badge })), ...headlines.map(({ title, detail, percent }) => ({ title, detail, badge: `${percent}% OFF` }))];

  return (
    <form action={action} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <input type="hidden" name="offers" value={JSON.stringify(offers)} />

      <div className="space-y-5">
        <Card title="Announcement" hint="The first message in the strip at the top of every store page. Leave it empty for none.">
          <input
            name="announcement"
            value={announcement}
            onChange={(event) => setAnnouncement(event.target.value)}
            maxLength={160}
            placeholder="e.g. Free delivery across India"
            className={inputClass}
          />
          <p className="mt-1.5 text-right text-xs text-gray-400 tabular-nums">{announcement.length}/160</p>
        </Card>

        <Card title="Buy more, save more" hint="A discount when the cart has enough pieces. Set the discount to 0 to pause an offer.">
          <div className="space-y-2.5">
            {bundles.length === 0 && <p className="text-sm text-gray-400">No quantity offers.</p>}
            {bundles.map((tier, index) => (
              <div key={index} className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
                {/* Each box stays with its words, so a narrow screen wraps whole phrases. */}
                <span className="inline-flex items-center gap-2">
                  Buy
                  <input
                    aria-label="Pieces in the cart"
                    type="number"
                    min={2}
                    max={50}
                    value={tier.items}
                    onChange={(event) => setBundles((list) => list.map((row, i) => (i === index ? { ...row, items: event.target.value } : row)))}
                    className={`${smallInput} w-16 sm:w-20`}
                  />
                  or more,
                </span>
                <span className="inline-flex items-center gap-2">
                  get
                  <input
                    aria-label="Percent off"
                    type="number"
                    min={0}
                    max={90}
                    step={0.5}
                    value={tier.percent}
                    onChange={(event) => setBundles((list) => list.map((row, i) => (i === index ? { ...row, percent: event.target.value } : row)))}
                    className={`${smallInput} w-16 sm:w-20`}
                  />
                  % off
                </span>
                <span className="ml-auto">
                  <RemoveButton label="Remove this offer" onClick={() => setBundles((list) => list.filter((_, i) => i !== index))} />
                </span>
              </div>
            ))}
          </div>
          <AddButton
            disabled={bundles.length >= maxTiers}
            onClick={() => {
              const last = num(bundles.at(-1)?.items ?? "2");
              setBundles((list) => [...list, { items: String(Math.min(50, last + 1)), percent: "5" }]);
            }}
          >
            Add quantity offer
          </AddButton>
        </Card>

        <Card title="Spend more, save more" hint="A discount when the cart reaches an amount.">
          <div className="space-y-2.5">
            {values.length === 0 && <p className="text-sm text-gray-400">No cart value offers.</p>}
            {values.map((tier, index) => (
              <div key={index} className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
                <span className="inline-flex items-center gap-2">
                  Cart of ₹
                  <input
                    aria-label="Cart value in rupees"
                    type="number"
                    min={0}
                    step={100}
                    value={tier.rupees}
                    onChange={(event) => setValues((list) => list.map((row, i) => (i === index ? { ...row, rupees: event.target.value } : row)))}
                    className={`${smallInput} w-28`}
                  />
                  or more,
                </span>
                <span className="inline-flex items-center gap-2">
                  get
                  <input
                    aria-label="Percent off"
                    type="number"
                    min={0}
                    max={90}
                    step={0.5}
                    value={tier.percent}
                    onChange={(event) => setValues((list) => list.map((row, i) => (i === index ? { ...row, percent: event.target.value } : row)))}
                    className={`${smallInput} w-16 sm:w-20`}
                  />
                  % off
                </span>
                <span className="ml-auto">
                  <RemoveButton label="Remove this offer" onClick={() => setValues((list) => list.filter((_, i) => i !== index))} />
                </span>
              </div>
            ))}
          </div>
          <AddButton
            disabled={values.length >= maxTiers}
            onClick={() => setValues((list) => [...list, { rupees: String(num(list.at(-1)?.rupees ?? "0") + 25_000), percent: "10" }])}
          >
            Add cart value offer
          </AddButton>
        </Card>

        <div className="grid gap-5 sm:grid-cols-2">
          <Card title="Pay online discount" hint="Extra off when the shopper pays by UPI, card or net banking. 0 turns it off.">
            <div className="flex items-center gap-2 text-sm text-gray-700">
              <input
                aria-label="Percent off for paying online"
                type="number"
                min={0}
                max={50}
                step={0.5}
                value={prepaid}
                onChange={(event) => setPrepaid(event.target.value)}
                className={`${smallInput} w-24`}
              />
              <span>% extra off</span>
            </div>
          </Card>
          <Card title="Discount limit" hint="All discounts together, coupons included, never go above this share of the cart.">
            <div className="flex items-center gap-2 text-sm text-gray-700">
              <span>Up to</span>
              <input
                aria-label="Most discount in percent"
                type="number"
                min={0}
                max={90}
                step={0.5}
                value={cap}
                onChange={(event) => setCap(event.target.value)}
                className={`${smallInput} w-24`}
              />
              <span>% of the cart</span>
            </div>
          </Card>
        </div>

        <p className="text-xs leading-relaxed text-gray-500">
          How a cart is priced: the better of the quantity and cart value offers, then a coupon, then the pay online discount,
          all within the limit. The cart, checkout and order use exactly these numbers.
        </p>

        <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-3 border-t border-gray-200 bg-gray-50/95 px-1 py-3 backdrop-blur-sm">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#2f6f57] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#265a47] disabled:cursor-wait disabled:opacity-80"
          >
            {pending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
            {pending ? "Saving…" : "Save offers"}
          </button>
          {state && (
            <p role="status" className={`flex items-center gap-1.5 text-sm ${state.ok ? "text-[#2f6f57]" : "text-red-600"}`}>
              {state.ok && <Check aria-hidden="true" className="size-4" />}
              {state.message}
            </p>
          )}
        </div>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          <h2 className="text-[15px] font-semibold text-gray-950">What shoppers see</h2>
          <p className="mt-1 text-xs text-gray-500">Updates as you type. Saved changes reach the store at once.</p>

          <p className="mt-4 text-xs font-medium text-gray-500">Strip at the top of the store</p>
          <div className="mt-1.5 overflow-hidden rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-800">
            {strip.length === 0 ? (
              <span className="text-gray-400">Hidden: nothing to show</span>
            ) : (
              <span className="line-clamp-2">{strip.join("  •  ")}</span>
            )}
          </div>

          <p className="mt-4 text-xs font-medium text-gray-500">Available offers on product pages</p>
          {cards.length === 0 ? (
            <p className="mt-1.5 text-sm text-gray-400">No offers to show.</p>
          ) : (
            <ul className="mt-1.5 divide-y divide-gray-100 rounded-lg border border-gray-200">
              {cards.map((card, index) => (
                <li key={`${card.title}-${index}`} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900">{card.title}</p>
                    <p className="text-xs text-gray-500">{card.detail}</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-[#e7f3ee] px-2 py-0.5 text-[11px] font-semibold text-[#1f4d3c]">{card.badge}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </form>
  );
}
