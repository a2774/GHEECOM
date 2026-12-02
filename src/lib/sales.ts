/**
 * Sales: a discount on product prices for a few days, on every product or on chosen ones. The admin
 * sets them up under Marketing → Sales; the store shows the lower price, and the cart, checkout and
 * order charge it. This file is the plain logic, shared by the server, the admin form and the tests.
 */

export type Sale = {
  id: string;
  /** Letters and numbers only; for the owner, never shown to shoppers. */
  name: string;
  type: "percent" | "fixed";
  /** A percentage (1 to 90) for "percent", paise for "fixed". */
  value: number;
  /** The sale runs from `startsAt` (inclusive) to `endsAt` (exclusive), both instants (ISO). */
  startsAt: string;
  endsAt: string;
  /** Shown to shoppers on the products in the sale. */
  terms: string;
  scope: "all" | "selected";
  productIds: number[];
  createdAt: string;
  /** Set when the owner ends the sale early. */
  stoppedAt: string | null;
};

export type SaleStatus = "scheduled" | "live" | "ended";

export const maxSaleDays = 30;
export const maxSaleTerms = 500;
export const saleNamePattern = /^[A-Za-z0-9]{3,30}$/;
/** A fixed discount never takes a price below this (₹1). */
const lowestPricePaise = 100;

const dayMs = 24 * 60 * 60 * 1000;
// India has no daylight saving, so Indian time is always UTC + 5:30.
const istOffsetMs = (5 * 60 + 30) * 60 * 1000;

/** When the sale really ends: its end date, or earlier if it was ended by hand. */
export function saleEnd(sale: Sale) {
  const end = new Date(sale.endsAt);
  if (sale.stoppedAt && new Date(sale.stoppedAt) < end) return new Date(sale.stoppedAt);
  return end;
}

export function saleStatus(sale: Sale, now: Date): SaleStatus {
  if (now >= saleEnd(sale)) return "ended";
  if (now < new Date(sale.startsAt)) return "scheduled";
  return "live";
}

export function liveSales(sales: Sale[], now: Date) {
  return sales.filter((sale) => saleStatus(sale, now) === "live");
}

export function saleAppliesTo(sale: Sale, productId: number) {
  return sale.scope === "all" || sale.productIds.includes(productId);
}

/** The price after one sale's discount. Never above the price, never below ₹1. */
export function discountedPaise(pricePaise: number, sale: Pick<Sale, "type" | "value">) {
  const lowered =
    sale.type === "percent" ? Math.round((pricePaise * (100 - sale.value)) / 100) : Math.max(lowestPricePaise, pricePaise - sale.value);
  return Math.min(pricePaise, lowered);
}

/** The lowest price the live sales give a product, and the sale that gives it (null when none applies). */
export function bestSalePrice(pricePaise: number, productId: number, sales: Sale[]) {
  let best = { pricePaise, sale: null as Sale | null };
  for (const sale of sales) {
    if (!saleAppliesTo(sale, productId)) continue;
    const price = discountedPaise(pricePaise, sale);
    if (price < best.pricePaise) best = { pricePaise: price, sale };
  }
  return best;
}

/** The next moment a sale starts or ends, so cached prices can refresh right then. */
export function nextSaleChange(sales: Sale[], now: Date): Date | null {
  const moments = sales
    .flatMap((sale) => [new Date(sale.startsAt), saleEnd(sale)])
    .filter((moment) => moment > now)
    .sort((a, b) => a.getTime() - b.getTime());
  return moments[0] ?? null;
}

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** "25% off" or "₹500 off". */
export function saleLabel(sale: Pick<Sale, "type" | "value">) {
  return sale.type === "percent" ? `${sale.value}% off` : `${rupees.format(sale.value / 100)} off`;
}

/** Midnight in India at the start of a "YYYY-MM-DD" day, as an instant. */
export function istDayStart(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date) - istOffsetMs);
}

/** "YYYY-MM-DD" of an instant, in Indian time. */
export function istDay(moment: Date) {
  const shifted = new Date(moment.getTime() + istOffsetMs);
  return shifted.toISOString().slice(0, 10);
}

/** Whole days from the first to the last day, both counted (1 Dec to 10 Dec is 10 days). */
export function saleDays(firstDay: string, lastDay: string) {
  return Math.round((istDayStart(lastDay).getTime() - istDayStart(firstDay).getTime()) / dayMs) + 1;
}

/** What is wrong with a new sale's dates, or null when they are fine. `today` is "YYYY-MM-DD" in India. */
export function saleDatesProblem(firstDay: string, lastDay: string, today: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(firstDay) || !/^\d{4}-\d{2}-\d{2}$/.test(lastDay)) return "Choose a start and an end date.";
  if (firstDay < today) return "The sale cannot start in the past.";
  if (lastDay < firstDay) return "The end date must be on or after the start date.";
  if (saleDays(firstDay, lastDay) > maxSaleDays) return `A sale can run for up to ${maxSaleDays} days.`;
  return null;
}

/**
 * How long a cached page with sale prices may be kept: until the next sale starts or ends when that is
 * within the hour, otherwise the usual hour. Pass the result to `cacheLife`.
 */
export function saleCacheLife(changesAt: string | null, now: Date) {
  // The same as Next's "hours" profile: 5 minutes in the browser, refreshed after an hour, kept a day.
  const hours = { stale: 300, revalidate: 3600, expire: 86_400 };
  if (!changesAt) return hours;
  const seconds = Math.ceil((new Date(changesAt).getTime() - now.getTime()) / 1000);
  if (seconds > 3600) return hours;
  return { stale: 60, revalidate: Math.max(60, seconds), expire: 86_400 };
}
