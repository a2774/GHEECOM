import assert from "node:assert/strict";
import { test } from "node:test";

import { dashboardWindow, isDashboardRange, istDayKey, percentChange } from "./dashboard-range";

// 1 December 2026, 10:30 in India (05:00 UTC).
const now = new Date("2026-12-01T05:00:00Z");

test("today starts at midnight in India and is compared with yesterday up to the same time", () => {
  const window = dashboardWindow("today", now);
  assert.equal(window.start.toISOString(), "2026-11-30T18:30:00.000Z");
  assert.equal(window.previousStart.toISOString(), "2026-11-29T18:30:00.000Z");
  assert.equal(window.previousEnd.toISOString(), "2026-11-30T05:00:00.000Z");
  assert.equal(window.bucket, "hour");
  assert.equal(window.buckets.length, 24);
  assert.deepEqual(window.buckets.slice(0, 2).map(({ key, label }) => [key, label]), [["00", "12am"], ["01", "1am"]]);
  // At 10:30 the hours up to 10am have come; 11am onwards have not.
  assert.deepEqual([window.buckets[10].upcoming, window.buckets[11].upcoming], [false, true]);
});

test("7 days are today and the six days before, compared with the seven days before that", () => {
  const window = dashboardWindow("7d", now);
  assert.equal(window.start.toISOString(), "2026-11-24T18:30:00.000Z");
  assert.equal(window.previousStart.toISOString(), "2026-11-17T18:30:00.000Z");
  assert.equal(window.previousEnd.toISOString(), window.start.toISOString());
  assert.deepEqual(window.buckets.map(({ key }) => key), [
    "2026-11-25",
    "2026-11-26",
    "2026-11-27",
    "2026-11-28",
    "2026-11-29",
    "2026-11-30",
    "2026-12-01",
  ]);
  assert.equal(window.compareLabel, "previous 7 days");
});

test("30 and 90 days have one point a day, ending today", () => {
  for (const [range, days] of [["30d", 30], ["90d", 90]] as const) {
    const window = dashboardWindow(range, now);
    assert.equal(window.buckets.length, days);
    assert.equal(window.buckets.at(-1)?.key, "2026-12-01");
  }
});

test("12 months are this month and the eleven before, one point a month", () => {
  const window = dashboardWindow("12m", now);
  assert.equal(window.start.toISOString(), "2025-12-31T18:30:00.000Z");
  assert.equal(window.previousStart.toISOString(), "2024-12-31T18:30:00.000Z");
  assert.deepEqual([window.buckets[0].key, window.buckets.at(-1)?.key], ["2026-01", "2026-12"]);
  assert.equal(window.buckets.length, 12);
});

test("the day key follows the Indian date, not the UTC one", () => {
  assert.equal(istDayKey(new Date("2026-11-30T19:00:00Z")), "2026-12-01");
  assert.equal(istDayKey(new Date("2026-11-30T18:00:00Z")), "2026-11-30");
});

test("percent change, with nothing to compare against an empty period", () => {
  assert.equal(percentChange(120, 100), 20);
  assert.equal(percentChange(50, 100), -50);
  assert.equal(percentChange(10, 0), null);
  assert.equal(isDashboardRange("30d"), true);
  assert.equal(isDashboardRange("1y"), false);
});
