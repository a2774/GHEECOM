"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import { dayLabel } from "@/lib/time-ago";
import type { Notice } from "@/server/services/admin-notifications";

import { NoticeRow } from "./notification-bell";
import { countNew, useSeenNotices } from "./use-admin-feed";

const minute = 60_000;
const subscribeMinute = (onChange: () => void) => {
  const timer = window.setInterval(onChange, 30_000);
  return () => window.clearInterval(timer);
};
const currentMinute = () => Math.floor(Date.now() / minute) * minute;

/**
 * Every notification of the last 30 days, under a heading for each day ("Today", "Yesterday", …),
 * newest first. New ones have a dot until "Mark all as read" (opening the bell does the same).
 */
export function NotificationFeed({ notices, renderedAt }: { notices: Notice[]; renderedAt: number }) {
  // The server's time while the page first shows, then this browser's, moving on every minute.
  const now = useSyncExternalStore(subscribeMinute, currentMinute, () => renderedAt);
  const { seenAt, markSeen } = useSeenNotices();
  const fresh = countNew(notices, seenAt);

  const days: { label: string; notices: Notice[] }[] = [];
  for (const notice of notices) {
    const label = dayLabel(notice.at, now);
    const last = days.at(-1);
    if (last?.label === label) last.notices.push(notice);
    else days.push({ label, notices: [notice] });
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-3.5">
        <h2 className="text-base font-semibold text-gray-900">
          Activity{" "}
          {fresh > 0 && <span className="ml-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-red-100">{fresh} new</span>}
        </h2>
        {fresh > 0 && (
          <button
            type="button"
            onClick={markSeen}
            className="cursor-pointer rounded-lg px-2.5 py-1.5 text-sm font-semibold text-[#2f6f57] transition-colors hover:bg-[#e7f3ee]"
          >
            Mark all as read
          </button>
        )}
      </div>

      {notices.length === 0 ? (
        <p className="px-5 py-16 text-center text-sm text-gray-500">
          Nothing happened in the last 30 days. New orders, enquiries, reviews and sign-ups will show here.
        </p>
      ) : (
        days.map((day) => (
          <div key={day.label}>
            <h3 className="border-b border-gray-100 bg-gray-50 px-5 py-2 text-xs font-semibold tracking-wide text-gray-500 uppercase">
              {day.label}
            </h3>
            <ul className="divide-y divide-gray-100">
              {day.notices.map((notice) => (
                <li key={notice.id}>
                  <Link
                    href={notice.href}
                    className="flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:outline-none"
                  >
                    <NoticeRow notice={notice} now={now} isNew={seenAt !== null && Date.parse(notice.at) > seenAt} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
