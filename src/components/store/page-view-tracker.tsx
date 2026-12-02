"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const visitorKey = "ghe-visitor";
const visitKey = "ghe-visit";
// A visit ends after 30 minutes without opening a page, as most analytics tools count it.
const visitLength = 30 * 60 * 1000;

type Visit = { id: string; at: number; referrer: string; utm: string };

function randomId() {
  return typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

// Storage can be blocked (private windows, strict settings); counting then simply starts afresh.
function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

// Only the first page of a page load knows the outside link the shopper came from.
let firstPage = true;
let lastSent = { path: "", at: 0 };

/**
 * Tells the store which page a shopper opened, for the admin Traffic page. It sends the page, a random
 * id for this browser and one for the visit, and where the visit came from. Nothing personal is sent.
 */
export function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const now = Date.now();
    // Development renders effects twice; one page opened is one view.
    if (navigator.webdriver || (lastSent.path === pathname && now - lastSent.at < 2000)) return;
    lastSent = { path: pathname, at: now };

    let visitorId = read(visitorKey);
    if (!visitorId) {
      visitorId = randomId();
      write(visitorKey, visitorId);
    }

    let visit: Visit | null = null;
    try {
      visit = JSON.parse(read(visitKey) ?? "null") as Visit | null;
    } catch {}
    if (!visit || now - visit.at > visitLength) {
      let referrer = "";
      try {
        if (firstPage && document.referrer && new URL(document.referrer).host !== location.host) referrer = document.referrer;
      } catch {}
      const utm = firstPage ? (new URLSearchParams(location.search).get("utm_source") ?? "") : "";
      visit = { id: randomId(), at: now, referrer, utm };
    }
    visit.at = now;
    firstPage = false;
    write(visitKey, JSON.stringify(visit));

    const body = JSON.stringify({ path: pathname, visitorId, visitId: visit.id, referrer: visit.referrer, utmSource: visit.utm });
    const sent = typeof navigator.sendBeacon === "function" && navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    if (!sent) {
      fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {});
    }
  }, [pathname]);

  return null;
}
