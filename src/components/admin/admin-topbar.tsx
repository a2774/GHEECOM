"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { useAdminMode } from "@/components/admin/admin-mode-context";
import { BackButton } from "@/components/admin/back-button";
import { NotificationBell } from "@/components/admin/notification-bell";
import { ensureAdminHint, useAdminFeed } from "@/components/admin/use-admin-feed";
import type { AdminIdentity } from "@/server/auth/admin-session";

const routeTitleMap: Record<string, string> = {
  "/admin": "Dashboard",
  "/admin/traffic": "Shop stats",
  "/admin/notifications": "Notifications",
  "/admin/products": "Products",
  "/admin/products/new": "New product",
  "/admin/categories": "Categories",
  "/admin/inventory": "Inventory",
  "/admin/orders": "Orders",
  "/admin/abandoned": "Abandoned carts",
  "/admin/returns": "Returns",
  "/admin/payments": "Payments",
  "/admin/razorpay": "Razorpay",
  "/admin/customers": "Customers",
  "/admin/support": "Support desk",
  "/admin/enquiries": "Enquiries",
  "/admin/subscribers": "Subscribers",
  "/admin/reviews": "Reviews",
  "/admin/preview": "Store preview",
  "/admin/marketing": "Marketing",
  "/admin/marketing/sales": "Marketing",
  "/admin/marketing/coupons": "Marketing",
  "/admin/marketing/banners": "Marketing",
  "/admin/email": "Email",
  "/admin/settings": "Settings",
  "/admin/team": "Team",
  "/admin/audit": "Audit log",
};

/** The page title for `pathname`, also for pages inside a section, such as one order. */
function titleFor(pathname: string) {
  if (routeTitleMap[pathname]) return routeTitleMap[pathname];
  const section = Object.keys(routeTitleMap)
    .filter((route) => route !== "/admin" && pathname.startsWith(`${route}/`))
    .sort((a, b) => b.length - a.length)[0];
  return section ? routeTitleMap[section] : "Admin";
}

/**
 * The bar along the top of the admin, in the same light gray as the sidebar and the page: Back, the
 * page's name, the Normal / Pro switch, the notifications bell, a link to the store and the signed-in role.
 */
export function AdminTopBar({ admin }: { admin: AdminIdentity }) {
  const pathname = usePathname();
  const { setMode, isPro } = useAdminMode();
  const { feed } = useAdminFeed();

  // Lets the store's header show the Shop Manager button and the bell in this browser too.
  useEffect(() => ensureAdminHint(), []);

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between gap-3 border-b border-gray-200 bg-gray-50/95 px-4 backdrop-blur-md sm:h-16 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        {/* Back on every page except the dashboard; opened directly it goes up one level (order -> orders -> dashboard) */}
        {pathname !== "/admin" && (
          <BackButton fallbackHref={pathname.split("/").slice(0, -1).join("/") || "/admin"}>Back</BackButton>
        )}
        <span className="truncate text-sm font-semibold text-gray-900">{titleFor(pathname)}</span>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <div role="group" aria-label="Menu size" className="hidden items-center rounded-lg bg-gray-200/70 p-0.5 lg:flex">
          {(
            [
              { key: "normal", label: "Normal", active: !isPro },
              { key: "pro", label: "Pro", active: isPro },
            ] as const
          ).map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={option.active}
              onClick={() => setMode(option.key)}
              title={option.key === "normal" ? "Show the daily pages only" : "Show every page"}
              className={`cursor-pointer rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                option.active ? "bg-white text-gray-950 shadow-2xs" : "text-gray-600 hover:text-gray-950"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <NotificationBell
          notices={feed?.notices ?? []}
          todo={feed?.todo ?? []}
          triggerClassName="relative flex size-9 cursor-pointer items-center justify-center rounded-lg text-gray-700 outline-none transition-colors hover:bg-gray-200/70 hover:text-gray-950 focus-visible:ring-2 focus-visible:ring-[#2f6f57]/40 data-[state=open]:bg-gray-200/70"
        />

        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-200/70 hover:text-gray-950 sm:inline-flex"
        >
          Store
          <ExternalLink aria-hidden="true" className="size-3.5" />
        </Link>

        <span className="hidden rounded-full bg-gray-200/70 px-2.5 py-1 text-xs font-medium text-gray-700 capitalize md:inline-flex">
          {admin.role}
        </span>
      </div>
    </header>
  );
}
