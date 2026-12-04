import assert from "node:assert/strict";
import { test } from "node:test";

import { dayLabel, timeAgo } from "./time-ago";

// 4 Dec 2026, 12:00 in India (06:30 UTC).
const now = Date.parse("2026-12-04T06:30:00Z");
const before = (ms: number) => new Date(now - ms).toISOString();

test("recent times read as minutes and hours", () => {
  assert.equal(timeAgo(before(20_000), now), "Just now");
  assert.equal(timeAgo(before(5 * 60_000), now), "5 min ago");
  assert.equal(timeAgo(before(60 * 60_000), now), "1 hour ago");
  assert.equal(timeAgo(before(23 * 60 * 60_000), now), "23 hours ago");
});

test("older times read as days, then as the date", () => {
  assert.equal(timeAgo(before(25 * 60 * 60_000), now), "1 day ago");
  assert.equal(timeAgo(before(6 * 24 * 60 * 60_000), now), "6 days ago");
  assert.equal(timeAgo("2026-11-20T06:30:00Z", now), "20 Nov");
});

test("a time a little in the future (a clock out of step) is just now", () => {
  assert.equal(timeAgo(new Date(now + 30_000).toISOString(), now), "Just now");
});

test("day headings follow India time", () => {
  // 00:30 on 4 Dec in India is still 3 Dec in UTC.
  assert.equal(dayLabel("2026-12-03T19:00:00Z", now), "Today");
  assert.equal(dayLabel("2026-12-03T18:00:00Z", now), "Yesterday");
  assert.match(dayLabel("2026-11-30T10:00:00Z", now), /30 Nov/);
});
