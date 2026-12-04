import { cacheLife, cacheTag } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { type NavColumn, shopColumns } from "@/lib/navigation";
import { listNavCategories } from "@/server/services/catalog";

import { AccountButton, headerIconClass } from "./account-button";
import { HeaderLinks } from "./header-links";
import { HeaderShell } from "./header-shell";
import { MobileMenu } from "./mobile-menu";
import { MobileSearch } from "./mobile-search";
import { OfferTicker } from "./offer-ticker";
import { ShopManagerSlot } from "./shop-manager-slot";
import { ShopMenu } from "./shop-menu";
import { SiteSearch } from "./site-search";

// `prefetch` loads the whole listing (the cached products for that link) before the click, so the
// page opens without a loading state. It costs one server request per link, so only the busiest one has it.
const navItems = [
  { label: "Ready to ship", href: "/products?ready=on", prefetch: true },
  { label: "Custom", href: "/services/custom-carpets", prefetch: false },
  { label: "Our Story", href: "/about", prefetch: false },
];

const mobileMenuItems = [
  { label: "Our story", href: "/about" },
  { label: "Track order", href: "/track" },
  { label: "Contact", href: "/contact" },
  { label: "Wishlist", href: "/wishlist" },
];

async function loadColumns() {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  return shopColumns(await listNavCategories());
}

/**
 * The white header row, like a shop app: the menu button (phones), the logo, the main links, the search
 * box (wide screens; a search icon elsewhere), then account, wishlist and cart. When the shop's owner
 * or team is signed in, the notifications bell and the Shop Manager button come before Account.
 */
function HeaderRow({ columns }: { columns: NavColumn[] }) {
  return (
    <div className="relative mx-auto flex h-16 max-w-7xl items-center gap-1.5 px-4 sm:gap-3 sm:px-6 lg:px-8">
      <MobileMenu columns={columns} items={mobileMenuItems} />

      {/* On a wide screen the name never shrinks; the search box gives way instead. */}
      <Link href="/" aria-label="Ganga Handmade Export, home" className="flex min-w-0 shrink items-center gap-2 sm:gap-2.5 lg:shrink-0">
        <Image src="/brand-symbol.svg" alt="" width={40} height={40} priority className="size-9 shrink-0 sm:size-10" />
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[0.88rem] font-semibold text-[#111] sm:text-base">
            Ganga Handmade<span className="max-sm:hidden"> Export</span>
          </span>
          <span className="block truncate text-[0.6rem] font-medium tracking-[0.16em] text-[#8a7a5c] uppercase">
            <span className="sm:hidden">Export</span>
            <span className="max-sm:hidden">Handmade in Bhadohi</span>
          </span>
        </span>
      </Link>

      <nav aria-label="Main" className="ml-6 hidden shrink-0 items-center gap-6 whitespace-nowrap lg:flex">
        <ShopMenu columns={columns} />
        {navItems.map(({ label, href, prefetch }) => (
          <Link
            key={label}
            href={href}
            prefetch={prefetch ? true : "auto"}
            className="relative py-2 text-[0.92rem] font-medium text-[#333] transition-colors after:absolute after:inset-x-0 after:bottom-0.5 after:h-0.5 after:origin-left after:scale-x-0 after:bg-[#111] after:transition-transform after:content-[''] hover:text-[#111] hover:after:scale-x-100"
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="flex-1" />
      <SiteSearch className="hidden w-[18rem] min-w-[11rem] shrink xl:block 2xl:w-[24rem]" />

      <div className="flex shrink-0 items-center sm:gap-0.5 xl:ml-3 xl:gap-1">
        <MobileSearch buttonClass={headerIconClass} />
        <ShopManagerSlot />
        <AccountButton />
        <HeaderLinks />
      </div>
    </div>
  );
}

async function HeaderRowWithMenu() {
  // Outside the cache, so a database error is not remembered as an empty menu.
  const columns = await loadColumns().catch(() => shopColumns([]));
  return <HeaderRow columns={columns} />;
}

export function SiteHeader() {
  return (
    <>
      <Suspense>
        <OfferTicker />
      </Suspense>
      <HeaderShell>
        {/* The row shows at once; the Shop menu fills in when the categories arrive. */}
        <Suspense fallback={<HeaderRow columns={shopColumns([])} />}>
          <HeaderRowWithMenu />
        </Suspense>
      </HeaderShell>
    </>
  );
}
