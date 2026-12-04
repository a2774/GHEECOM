"use client";

import { Store } from "lucide-react";
import Link from "next/link";

import { NotificationBell } from "@/components/admin/notification-bell";
import { useAdminFeed } from "@/components/admin/use-admin-feed";

import { headerIconClass, headerIconLabelClass } from "./account-button";

/**
 * For the shop's owner and team, in the store's header: the Shop Manager button, which opens the admin
 * panel (or its login page once the session has ended), and the notifications bell while signed in.
 */
export default function ShopManagerTools() {
  const { feed, signedIn } = useAdminFeed();

  return (
    <>
      {/* On a phone the header has no room for it; the bell is in the panel's top bar. */}
      {feed && (
        <NotificationBell
          notices={feed.notices}
          todo={feed.todo}
          triggerClassName={`${headerIconClass} cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#2f6f57]/40 data-[state=open]:bg-[#f5f3ef] max-sm:hidden`}
          labelClassName={headerIconLabelClass}
          showShopManager
        />
      )}
      <Link
        href={signedIn ? "/admin" : "/admin/login"}
        prefetch={false}
        aria-label="Shop Manager"
        className={`group ${headerIconClass}`}
      >
        <span
          aria-hidden="true"
          className="flex size-8 items-center justify-center rounded-full bg-[#e7f3ee] text-[#2f6f57] transition-colors group-hover:bg-[#d6ebe2] xl:-my-1 xl:size-7"
        >
          <Store className="size-[1.1rem]" strokeWidth={1.9} />
        </span>
        <span className={headerIconLabelClass}>Shop Manager</span>
        {/* The name on hover, where it is not written under the icon. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-full left-1/2 z-50 mt-1 -translate-x-1/2 rounded-md bg-[#1f4d3c] px-2.5 py-1 text-xs font-medium whitespace-nowrap text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 xl:hidden"
        >
          Shop Manager
        </span>
      </Link>
    </>
  );
}
