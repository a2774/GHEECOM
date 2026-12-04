"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import type { AdminIdentity } from "@/server/auth/admin-session";
import type { Notice, TodoItem } from "@/server/services/admin-notifications";

export type AdminFeed = { admin: AdminIdentity; notices: Notice[]; todo: TodoItem[] };

// Set when the shop's owner or a team member signs in (see server/auth/admin-session) and kept for a
// year: it holds no secret, it only says "an admin uses this browser", so the store's header shows the
// Shop Manager button here and nowhere else. Signing out removes it.
const hintCookie = "ghe_admin";
const hintMaxAge = 365 * 24 * 60 * 60;
const hintEvent = "ghe-admin-hint";
// A browser is asked once whether an admin is signed in there, for a session that began before the
// hint existed. After that only browsers with the hint ask.
const probedKey = "ghe-admin-probed";
const refreshMs = 60_000;

export function hasAdminHint() {
  return document.cookie.split(";").some((part) => part.trim() === `${hintCookie}=1`);
}

export function subscribeAdminHint(onChange: () => void) {
  window.addEventListener(hintEvent, onChange);
  return () => window.removeEventListener(hintEvent, onChange);
}

/** Marks this browser as an admin's. Opening the panel calls it. */
export function ensureAdminHint() {
  if (hasAdminHint()) return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${hintCookie}=1; Path=/; Max-Age=${hintMaxAge}; SameSite=Lax${secure}`;
  window.dispatchEvent(new Event(hintEvent));
}

// One request at a time for the whole page, and the last answer kept for the next component.
let latest: AdminFeed | null = null;
let inflight: Promise<AdminFeed | null | undefined> | null = null;

/** The feed, `null` when no admin is signed in, or `undefined` when it could not be told. */
function loadFeed() {
  inflight ??= (async () => {
    try {
      const response = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (response.status === 401) return null;
      if (!response.ok) return undefined;
      return (await response.json()) as AdminFeed;
    } catch {
      return undefined;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/**
 * Once per browser without the hint: asks whether an admin is signed in, and if so sets the hint so
 * the Shop Manager button appears. Shoppers get a quick "no" that touches no database.
 */
export function probeAdminOnce() {
  try {
    if (hasAdminHint() || localStorage.getItem(probedKey)) return;
    localStorage.setItem(probedKey, "1");
  } catch {
    return;
  }
  void loadFeed().then((feed) => {
    if (feed) ensureAdminHint();
  });
}

/**
 * The signed-in admin and the shop's latest news, fetched in the browser and refreshed every minute
 * while the tab is in view. `signedIn` is false when the admin session has ended (the Shop Manager
 * button then leads to the login page).
 */
export function useAdminFeed() {
  const [feed, setFeed] = useState<AdminFeed | null>(latest);
  const [signedIn, setSignedIn] = useState(true);

  useEffect(() => {
    let alive = true;
    let ended = false;
    const update = () => {
      void loadFeed().then((next) => {
        if (!alive || next === undefined) return;
        latest = next;
        ended = next === null;
        setFeed(next);
        setSignedIn(next !== null);
      });
    };
    const whenVisible = () => {
      if (document.visibilityState === "visible" && !ended) update();
    };

    update();
    const timer = window.setInterval(whenVisible, refreshMs);
    document.addEventListener("visibilitychange", whenVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", whenVisible);
    };
  }, []);

  return { feed, signedIn };
}

const seenKey = "ghe-admin-notices-seen";
const seenEvent = "ghe-notices-seen";
const firstVisitWindowMs = 7 * 24 * 60 * 60 * 1000;

// Kept here too, for a browser that blocks storage; and the first-visit time is fixed once per page,
// so reading it twice gives the same answer.
let seenInMemory: number | null = null;
let firstVisitSeen: number | null = null;

function readSeen() {
  let stored: number | null = null;
  try {
    const value = Number(localStorage.getItem(seenKey));
    if (Number.isFinite(value) && value > 0) stored = value;
  } catch {
    // Storage is blocked: the time kept in memory is used.
  }
  firstVisitSeen ??= Date.now() - firstVisitWindowMs;
  return Math.max(stored ?? 0, seenInMemory ?? 0) || firstVisitSeen;
}

function subscribeSeen(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(seenEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(seenEvent, onChange);
  };
}

/**
 * When the admin last looked at the notifications, kept in this browser (other tabs follow). Anything
 * newer is "new". The first time, the last 7 days count as new. `null` while rendering on the server.
 */
export function useSeenNotices() {
  const seenAt = useSyncExternalStore(subscribeSeen, readSeen, () => null);

  const markSeen = useCallback(() => {
    seenInMemory = Date.now();
    try {
      localStorage.setItem(seenKey, String(seenInMemory));
    } catch {
      // Kept in memory instead.
    }
    window.dispatchEvent(new Event(seenEvent));
  }, []);

  return { seenAt, markSeen };
}

/** How many notices arrived after `seenAt`. */
export function countNew(notices: Notice[], seenAt: number | null) {
  if (seenAt === null) return 0;
  return notices.filter((notice) => Date.parse(notice.at) > seenAt).length;
}
