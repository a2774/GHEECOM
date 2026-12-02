import assert from "node:assert/strict";
import { test } from "node:test";

import { trackedPath, trafficSource } from "./traffic-source";

const site = "gangahandmade.com";

test("a link's utm_source wins, with common short names", () => {
  assert.equal(trafficSource("https://www.google.com/", "ig", site), "Instagram");
  assert.equal(trafficSource("", "WhatsApp", site), "WhatsApp");
  assert.equal(trafficSource("", "diwali-flyer", site), "Diwali-flyer");
});

test("the linking site decides the source", () => {
  assert.equal(trafficSource("https://www.google.co.in/", "", site), "Google");
  assert.equal(trafficSource("https://l.instagram.com/", "", site), "Instagram");
  assert.equal(trafficSource("https://m.facebook.com/story", "", site), "Facebook");
  assert.equal(trafficSource("https://web.whatsapp.com/", "", site), "WhatsApp");
  assert.equal(trafficSource("https://mail.google.com/mail/u/0/", "", site), "Email");
  assert.equal(trafficSource("https://www.carpetblog.in/best-rugs", "", site), "carpetblog.in");
});

test("no referrer, a broken one or the store itself is direct", () => {
  assert.equal(trafficSource("", "", site), "Direct");
  assert.equal(trafficSource("not a url", "", site), "Direct");
  assert.equal(trafficSource("https://www.gangahandmade.com/products", "", site), "Direct");
});

test("only store pages are recorded, and account pages without order numbers", () => {
  assert.equal(trackedPath("/products/blue-shaggy"), "/products/blue-shaggy");
  assert.equal(trackedPath("/account/orders/GHE-261130-292456"), "/account");
  assert.equal(trackedPath("/admin"), null);
  assert.equal(trackedPath("/api/track"), null);
  assert.equal(trackedPath("products"), null);
});
