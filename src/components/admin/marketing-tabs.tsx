"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const marketingTabs = [
  { href: "/admin/marketing", label: "Offers" },
  { href: "/admin/marketing/sales", label: "Sales" },
  { href: "/admin/marketing/coupons", label: "Coupons" },
  { href: "/admin/marketing/banners", label: "Banners" },
] as const;

/** Offers / Sales / Coupons / Banners, with the open one underlined. */
export function MarketingTabs() {
  const pathname = usePathname();
  return <MarketingTabList active={pathname} />;
}

/** The tab row itself; `active` is the open page's path (empty while it is not known yet). */
export function MarketingTabList({ active }: { active: string }) {
  return (
    <nav aria-label="Marketing" className="flex gap-1 border-b border-gray-200">
      {marketingTabs.map(({ href, label }) => {
        // A tab stays marked on its own pages too, such as "Set up a sale" under Sales.
        const current = href === "/admin/marketing" ? active === href : active === href || active.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors ${
              current ? "border-[#2f6f57] text-[#1f4d3c]" : "border-transparent text-gray-500 hover:text-gray-900"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
