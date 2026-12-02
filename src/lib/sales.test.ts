import assert from "node:assert/strict";
import { test } from "node:test";

import {
  bestSalePrice,
  discountedPaise,
  istDayStart,
  nextSaleChange,
  type Sale,
  saleCacheLife,
  saleDatesProblem,
  saleDays,
  saleLabel,
  saleStatus,
} from "./sales";

function sale(overrides: Partial<Sale> = {}): Sale {
  return {
    id: "s1",
    name: "WINTER25",
    type: "percent",
    value: 25,
    startsAt: "2026-12-01T18:30:00.000Z",
    endsAt: "2026-12-10T18:30:00.000Z",
    terms: "",
    scope: "all",
    productIds: [],
    createdAt: "2026-11-30T10:00:00.000Z",
    stoppedAt: null,
    ...overrides,
  };
}

test("a sale is scheduled before it starts, live while it runs and ended after, or when stopped early", () => {
  const s = sale();
  assert.equal(saleStatus(s, new Date("2026-12-01T18:00:00Z")), "scheduled");
  assert.equal(saleStatus(s, new Date("2026-12-05T00:00:00Z")), "live");
  assert.equal(saleStatus(s, new Date("2026-12-10T18:30:00Z")), "ended");
  assert.equal(saleStatus(sale({ stoppedAt: "2026-12-04T00:00:00.000Z" }), new Date("2026-12-05T00:00:00Z")), "ended");
});

test("discounts round to the paisa and never go below ₹1 or above the price", () => {
  assert.equal(discountedPaise(699_900, { type: "percent", value: 25 }), 524_925);
  assert.equal(discountedPaise(699_900, { type: "fixed", value: 50_000 }), 649_900);
  assert.equal(discountedPaise(20_000, { type: "fixed", value: 50_000 }), 100);
  assert.equal(discountedPaise(50, { type: "fixed", value: 500 }), 50);
});

test("the best live sale for a product wins, and a sale for other products does not apply", () => {
  const all = sale({ id: "a", value: 10 });
  const chosen = sale({ id: "b", value: 30, scope: "selected", productIds: [7] });
  assert.deepEqual(bestSalePrice(100_000, 7, [all, chosen]), { pricePaise: 70_000, sale: chosen });
  assert.deepEqual(bestSalePrice(100_000, 8, [all, chosen]), { pricePaise: 90_000, sale: all });
  assert.deepEqual(bestSalePrice(100_000, 8, [chosen]), { pricePaise: 100_000, sale: null });
});

test("dates: Indian days, up to 30 days, not in the past", () => {
  assert.equal(istDayStart("2026-12-02").toISOString(), "2026-12-01T18:30:00.000Z");
  assert.equal(saleDays("2026-12-02", "2026-12-10"), 9);
  assert.equal(saleDatesProblem("2026-12-02", "2026-12-10", "2026-12-02"), null);
  assert.match(saleDatesProblem("2026-12-01", "2026-12-10", "2026-12-02") ?? "", /past/);
  assert.match(saleDatesProblem("2026-12-05", "2026-12-04", "2026-12-02") ?? "", /after/);
  assert.match(saleDatesProblem("2026-12-02", "2027-01-05", "2026-12-02") ?? "", /30 days/);
});

test("cached prices refresh when the next sale starts or ends", () => {
  const now = new Date("2026-12-01T18:00:00Z");
  assert.equal(nextSaleChange([sale()], now)?.toISOString(), "2026-12-01T18:30:00.000Z");
  assert.deepEqual(saleCacheLife("2026-12-01T18:30:00.000Z", now), { stale: 60, revalidate: 1800, expire: 86_400 });
  assert.deepEqual(saleCacheLife("2026-12-03T00:00:00.000Z", now), { stale: 300, revalidate: 3600, expire: 86_400 });
  assert.deepEqual(saleCacheLife(null, now), { stale: 300, revalidate: 3600, expire: 86_400 });
  assert.equal(saleLabel({ type: "fixed", value: 50_000 }), "₹500 off");
});
