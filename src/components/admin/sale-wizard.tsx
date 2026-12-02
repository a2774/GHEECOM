"use client";

import { ArrowRight, Loader2, Search, Tag } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useActionState, useState } from "react";

import { OrderItemPhoto } from "@/components/store/order-item-photo";
import { formatPaise } from "@/lib/format";
import {
  discountedPaise,
  istDayStart,
  maxSaleDays,
  maxSaleTerms,
  saleDatesProblem,
  saleDays,
  saleLabel,
  saleNamePattern,
} from "@/lib/sales";
import { createSale, type SaleFormState } from "@/server/actions/admin-sales";

type SaleProduct = { id: number; title: string; imageId: string | null; pricePaise: number };

const percentChoices = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75];
const dayMs = 24 * 60 * 60 * 1000;
const dayFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

const fieldClass =
  "h-11 w-full rounded-lg border bg-white px-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:ring-4";
const okField = `${fieldClass} border-gray-300 focus:border-[#2f6f57] focus:ring-[#2f6f57]/10`;
const badField = `${fieldClass} border-red-500 bg-red-50/60 focus:border-red-600 focus:ring-red-500/10`;

/** "YYYY-MM-DD" `days` after another. */
function addDays(day: string, days: number) {
  return new Date(istDayStart(day).getTime() + days * dayMs + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const showDay = (day: string) => dayFormat.format(new Date(istDayStart(day).getTime() + 12 * 60 * 60 * 1000));

/** One question of the form: its label and help on the left, the answer on the right (stacked on a phone). */
function Row({ label, help, children }: { label: string; help: string; children: ReactNode }) {
  return (
    <div className="grid gap-3 py-5 md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] md:gap-8">
      <div>
        <p className="text-[15px] font-semibold text-gray-950">{label}</p>
        <p className="mt-1 text-sm leading-relaxed text-gray-500">{help}</p>
      </div>
      <div>{children}</div>
    </div>
  );
}

function FieldError({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 text-sm text-red-600">{children}</p>;
}

/** One line of the review: what it is on the left, the choice on the right. */
function Review({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6">
      <dt className="text-sm font-medium text-gray-500">{label}</dt>
      <dd className="text-sm text-gray-900">{children}</dd>
    </div>
  );
}

/**
 * "Set up a sale" in three steps: the discount, dates, terms and name; which products; then a review of
 * everything before the sale is saved. Each step is checked before moving on, and again on the server.
 */
export function SaleWizard({ today, takenNames, products }: { today: string; takenNames: string[]; products: SaleProduct[] }) {
  const [state, action, pending] = useActionState<SaleFormState, FormData>(createSale, null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [tried, setTried] = useState(false);

  const [type, setType] = useState<"percent" | "fixed">("percent");
  const [percent, setPercent] = useState("25");
  const [rupees, setRupees] = useState("");
  const [startDay, setStartDay] = useState(today);
  const [endDay, setEndDay] = useState(addDays(today, 6));
  const [terms, setTerms] = useState("");
  const [name, setName] = useState("");
  const [scope, setScope] = useState<"all" | "selected">("all");
  const [selected, setSelected] = useState<number[]>([]);
  const [search, setSearch] = useState("");

  const value = type === "percent" ? Number(percent) : Number(rupees);
  const discount = { type, value: type === "percent" ? value : Math.round(value * 100) };
  const errors = {
    value: type === "fixed" && !(value >= 1) ? "Enter an amount of ₹1 or more." : null,
    dates: saleDatesProblem(startDay, endDay, today),
    terms: terms.length > maxSaleTerms ? `Keep the terms to ${maxSaleTerms} characters.` : null,
    name: !name.trim()
      ? "Give the sale a name."
      : !saleNamePattern.test(name.trim())
        ? "Must contain only numbers and letters (3 to 30)."
        : takenNames.includes(name.trim().toLowerCase())
          ? "You already have a sale with this name."
          : null,
  };
  const stepOneOk = !errors.value && !errors.dates && !errors.terms && !errors.name;
  const stepTwoOk = scope === "all" || selected.length > 0;

  const shown = products.filter(({ title }) => title.toLowerCase().includes(search.trim().toLowerCase()));
  const included = scope === "all" ? products : products.filter(({ id }) => selected.includes(id));
  const example = included[0];
  const days = errors.dates ? 0 : saleDays(startDay, endDay);

  function next() {
    setTried(true);
    if (step === 1 && stepOneOk) {
      setTried(false);
      setStep(2);
    } else if (step === 2 && stepTwoOk) {
      setTried(false);
      setStep(3);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggle(id: number) {
    setSelected((list) => (list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id]));
  }

  return (
    <form
      action={action}
      // Enter in a box moves to the next step; the sale is only saved from the review, with Confirm sale.
      onKeyDown={(event) => {
        if (event.key === "Enter" && step < 3 && !(event.target instanceof HTMLTextAreaElement)) {
          event.preventDefault();
          next();
        }
      }}
      className="overflow-hidden rounded-2xl border border-gray-200 bg-white"
    >
      {/* Everything the server needs, from all three steps. */}
      <input type="hidden" name="name" value={name.trim()} />
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="value" value={type === "percent" ? percent : rupees} />
      <input type="hidden" name="startDay" value={startDay} />
      <input type="hidden" name="endDay" value={endDay} />
      <input type="hidden" name="terms" value={terms} />
      <input type="hidden" name="scope" value={scope} />
      <input type="hidden" name="productIds" value={selected.join(",")} />

      <div className="flex items-center gap-4 bg-gray-100 px-5 py-5 sm:px-8">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white text-gray-900 shadow-2xs">
          <Tag aria-hidden="true" className="size-5" />
        </span>
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-gray-950 sm:text-2xl">Set up a sale</h2>
          <p className="text-sm text-gray-500">Step {step} of 3</p>
        </div>
      </div>

      <div className="px-5 py-2 sm:px-8">
        {step === 1 && (
          <>
            <div className="pt-5">
              <h3 className="text-lg font-semibold text-gray-950">Customise your sale</h3>
              <p className="mt-1 text-sm text-gray-500">
                A sale can help clear stock, bring new customers and get shoppers to buy more. The discount is up to you.
              </p>
            </div>
            <div className="divide-y divide-gray-100">
              <Row label="Discount amount" help="A percentage off, or a fixed amount off every price in the sale.">
                <div className="grid gap-3 sm:grid-cols-2">
                  <select aria-label="Kind of discount" value={type} onChange={(event) => setType(event.target.value as "percent" | "fixed")} className={okField}>
                    <option value="percent">Percentage off</option>
                    <option value="fixed">Fixed amount off (₹)</option>
                  </select>
                  {type === "percent" ? (
                    <select aria-label="Percent off" value={percent} onChange={(event) => setPercent(event.target.value)} className={okField}>
                      {percentChoices.map((choice) => (
                        <option key={choice} value={choice}>
                          {choice}% off
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div>
                      <input
                        aria-label="Amount off in rupees"
                        type="number"
                        min={1}
                        step={1}
                        inputMode="numeric"
                        placeholder="e.g. 500"
                        value={rupees}
                        onChange={(event) => setRupees(event.target.value)}
                        className={tried && errors.value ? badField : okField}
                      />
                      {tried && errors.value && <FieldError>{errors.value}</FieldError>}
                    </div>
                  )}
                </div>
              </Row>

              <Row label="Sale duration" help={`From today or a later day, for up to ${maxSaleDays} days. Days are in India time.`}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-medium text-gray-500">
                    Starts
                    <input
                      type="date"
                      min={today}
                      value={startDay}
                      onChange={(event) => setStartDay(event.target.value)}
                      className={`mt-1 ${tried && errors.dates ? badField : okField}`}
                    />
                  </label>
                  <label className="text-xs font-medium text-gray-500">
                    Ends
                    <input
                      type="date"
                      min={startDay}
                      value={endDay}
                      onChange={(event) => setEndDay(event.target.value)}
                      className={`mt-1 ${tried && errors.dates ? badField : okField}`}
                    />
                  </label>
                </div>
                {errors.dates ? (
                  tried && <FieldError>{errors.dates}</FieldError>
                ) : (
                  <p className="mt-1.5 text-xs text-gray-500">
                    {days} {days === 1 ? "day" : "days"}: {showDay(startDay)} to {showDay(endDay)}
                  </p>
                )}
              </Row>

              <Row
                label="Terms and conditions (if any)"
                help="Any limits you want buyers to know about. Shown on the products in the sale while it runs."
              >
                <textarea
                  rows={3}
                  value={terms}
                  onChange={(event) => setTerms(event.target.value)}
                  placeholder="e.g. Not valid on custom orders."
                  className={`${tried && errors.terms ? badField : okField} h-auto py-2.5`}
                />
                <p className={`mt-1 text-right text-xs tabular-nums ${terms.length > maxSaleTerms ? "text-red-600" : "text-gray-400"}`}>
                  {Math.max(0, maxSaleTerms - terms.length)} characters remaining
                </p>
              </Row>

              <Row
                label="Sale name"
                help="Buyers will not see this; it is for you to find the sale. Each name must be new, and only letters and numbers."
              >
                <input
                  aria-label="Sale name"
                  value={name}
                  maxLength={30}
                  onChange={(event) => setName(event.target.value.toUpperCase())}
                  placeholder="e.g. WINTERSALE"
                  className={`${tried && errors.name ? badField : okField} max-w-sm uppercase`}
                />
                {tried && errors.name && <FieldError>{errors.name}</FieldError>}
              </Row>
            </div>
          </>
        )}

        {step === 2 && (
          <div className="py-5">
            <h3 className="text-lg font-semibold text-gray-950">Which products are in your sale?</h3>
            <p className="mt-1 text-sm text-gray-500">The discount can apply to the whole shop or only to the products you choose.</p>

            <div role="radiogroup" aria-label="Products in the sale" className="mt-5 grid gap-3 sm:grid-cols-2">
              {(
                [
                  { key: "all", title: "All products", text: "The whole shop: every live product, also ones you add during the sale." },
                  { key: "selected", title: "Select products", text: "Only the products you choose below." },
                ] as const
              ).map((option) => (
                <button
                  key={option.key}
                  type="button"
                  role="radio"
                  aria-checked={scope === option.key}
                  onClick={() => setScope(option.key)}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                    scope === option.key ? "border-[#2f6f57] bg-[#f4faf7] ring-1 ring-[#2f6f57]" : "border-gray-300 hover:border-gray-400"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${
                      scope === option.key ? "border-[#2f6f57]" : "border-gray-300"
                    }`}
                  >
                    {scope === option.key && <span className="size-2.5 rounded-full bg-[#2f6f57]" />}
                  </span>
                  <span>
                    <span className="block text-[15px] font-semibold text-gray-950">{option.title}</span>
                    <span className="mt-0.5 block text-sm text-gray-500">{option.text}</span>
                  </span>
                </button>
              ))}
            </div>

            {scope === "selected" && (
              <div className="mt-5 rounded-xl border border-gray-200">
                <div className="flex flex-wrap items-center gap-3 border-b border-gray-200 p-3">
                  <div className="relative min-w-0 flex-1">
                    <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-400" />
                    <input
                      aria-label="Search products"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search products"
                      className={`${okField} h-10 pl-9`}
                    />
                  </div>
                  <span className="text-sm text-gray-600 tabular-nums">{selected.length} selected</span>
                  <button
                    type="button"
                    onClick={() => setSelected((list) => [...new Set([...list, ...shown.map(({ id }) => id)])])}
                    className="cursor-pointer rounded-lg px-2.5 py-1.5 text-sm font-semibold text-gray-900 hover:bg-gray-100"
                  >
                    Select all
                  </button>
                  {selected.length > 0 && (
                    <button type="button" onClick={() => setSelected([])} className="cursor-pointer rounded-lg px-2.5 py-1.5 text-sm font-semibold text-gray-500 hover:bg-gray-100">
                      Clear
                    </button>
                  )}
                </div>
                <ul className="max-h-[26rem] divide-y divide-gray-100 overflow-y-auto">
                  {shown.length === 0 && <li className="p-6 text-center text-sm text-gray-400">No products match.</li>}
                  {shown.map((product) => {
                    const checked = selected.includes(product.id);
                    return (
                      <li key={product.id}>
                        <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-gray-50">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggle(product.id)}
                            className="size-4 shrink-0 cursor-pointer accent-[#2f6f57]"
                          />
                          <OrderItemPhoto imageId={product.imageId} color="Ivory" className="size-10" />
                          <span className="min-w-0 flex-1 truncate text-sm text-gray-900">{product.title}</span>
                          <span className="shrink-0 text-sm text-gray-500 tabular-nums">from {formatPaise(product.pricePaise)}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {tried && !stepTwoOk && <FieldError>Choose at least one product, or pick All products.</FieldError>}
          </div>
        )}

        {step === 3 && (
          <div className="py-5">
            <h3 className="text-lg font-semibold text-gray-950">Review and confirm</h3>
            <p className="mt-1 text-sm text-gray-500">Check the details. The sale starts on its first day and stops on its own after the last.</p>
            <dl className="mt-3 divide-y divide-gray-100 border-y border-gray-100">
              <Review label="Sale name">
                <span className="font-semibold">{name.trim()}</span> <span className="text-gray-500">(only you see this)</span>
              </Review>
              <Review label="Discount">
                <span className="font-semibold">{saleLabel(discount)}</span>
                {type === "fixed" && <span className="text-gray-500"> on each piece, never below ₹1</span>}
              </Review>
              <Review label="Dates">
                {showDay(startDay)} to {showDay(endDay)} · {days} {days === 1 ? "day" : "days"}
                <span className="block text-gray-500">From midnight at the start to midnight after the last day, India time.</span>
              </Review>
              <Review label="Products">
                {scope === "all" ? (
                  <>All products ({products.length} live now, and any you add during the sale)</>
                ) : (
                  <>
                    {included.length} {included.length === 1 ? "product" : "products"}:{" "}
                    <span className="text-gray-600">
                      {included
                        .slice(0, 5)
                        .map(({ title }) => title)
                        .join(", ")}
                      {included.length > 5 && ` and ${included.length - 5} more`}
                    </span>
                  </>
                )}
              </Review>
              <Review label="Terms">{terms.trim() ? terms.trim() : <span className="text-gray-500">None</span>}</Review>
              {example && (
                <Review label="Example price">
                  <span className="text-gray-600">{example.title}:</span>{" "}
                  <s className="text-gray-400">{formatPaise(example.pricePaise)}</s>{" "}
                  <ArrowRight aria-hidden="true" className="inline size-3.5 text-gray-400" />{" "}
                  <span className="font-semibold">{formatPaise(discountedPaise(example.pricePaise, discount))}</span>
                </Review>
              )}
              <Review label="Where shoppers see it">
                Sale prices on product cards and the product page (with a Sale tag and your terms), in the cart and at checkout.
              </Review>
            </dl>
            {state?.message && (
              <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
                {state.message}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-white px-5 py-4 sm:px-8">
        <Link
          href="/admin/marketing/sales"
          className="inline-flex h-11 items-center rounded-full bg-gray-100 px-5 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-200"
        >
          Cancel
        </Link>
        <div className="flex items-center gap-2">
          {step > 1 && (
            <button
              type="button"
              onClick={() => {
                setTried(false);
                setStep((current) => (current === 3 ? 2 : 1));
              }}
              className="h-11 cursor-pointer rounded-full border border-gray-300 bg-white px-5 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50"
            >
              Go back
            </button>
          )}
          {step < 3 ? (
            <button
              type="button"
              onClick={next}
              className="h-11 cursor-pointer rounded-full bg-[#2f6f57] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#265a47]"
            >
              {step === 1 ? "Continue" : "Review and confirm"}
            </button>
          ) : (
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#2f6f57] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#265a47] disabled:cursor-wait disabled:opacity-80"
            >
              {pending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              {pending ? "Saving…" : "Confirm sale"}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
