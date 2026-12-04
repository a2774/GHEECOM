import { Mail, Phone } from "lucide-react";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";

import { collectionLinks, roomLinks, serviceLinks } from "@/lib/navigation";
import { siteName, supportEmail } from "@/lib/site";
import { getStoreSettings, type StoreInfo } from "@/server/services/settings";

import { BrandLogo } from "./brand-logo";
import { NewsletterForm } from "./newsletter-form";

const footerLinks = [
  { title: "Shop", links: collectionLinks.slice(0, 4) },
  { title: "Rooms", links: roomLinks.slice(0, 4) },
  { title: "Services", links: serviceLinks },
  {
    title: "Help",
    links: [
      { label: "Track your order", href: "/track" },
      { label: "Contact us", href: "/contact" },
      { label: "Our story", href: "/about" },
      { label: "Our store", href: "/our-store" },
    ],
  },
];

// The policies sit in the bottom line, so the columns above stay short.
const policyLinks = [
  { label: "Shipping", href: "/policies/shipping" },
  { label: "Returns", href: "/policies/returns" },
  { label: "Privacy", href: "/policies/privacy" },
  { label: "Terms", href: "/policies/terms" },
];

async function loadStore(): Promise<StoreInfo> {
  "use cache";
  cacheTag("storefront");
  cacheLife("hours");
  return (await getStoreSettings()).store;
}

/**
 * The footer: the shop's name, contact and newsletter on the left and four short link columns on the
 * right, all on one row on a wide screen, then a thin line with the copyright, the policies and the
 * social links.
 */
export async function SiteFooter() {
  const store: StoreInfo | null = await loadStore().catch(() => null);
  const socials = [
    { label: "Instagram", href: store?.instagram },
    { label: "YouTube", href: store?.youtube },
  ].filter((social): social is { label: string; href: string } => Boolean(social.href));

  return (
    <footer className="bg-ink text-primary-foreground">
      <div className="mx-auto max-w-7xl px-4 pt-10 pb-6 sm:px-6 lg:px-8 lg:pt-12">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,2fr)] lg:gap-14">
          <div className="max-w-sm">
            <Link href="/" className="flex items-center gap-3" aria-label={`${siteName}, home`}>
              <BrandLogo className="block size-12 shrink-0" />
              <span className="leading-tight">
                <span className="block text-base font-medium text-white">{siteName}</span>
                <span className="block text-xs text-white/55">Handmade carpets from Bhadohi</span>
              </span>
            </Link>

            <address className="mt-5 space-y-1.5 text-sm text-white/65 not-italic">
              {store?.address && <p className="whitespace-pre-line">{store.address}</p>}
              {store?.phone && (
                <p>
                  <a
                    href={`tel:${store.phone.replace(/\s/g, "")}`}
                    className="inline-flex items-center gap-2 transition-colors hover:text-white"
                  >
                    <Phone aria-hidden="true" className="size-3.5" />
                    {store.phone}
                  </a>
                </p>
              )}
              <p>
                <a
                  href={`mailto:${supportEmail}`}
                  className="inline-flex items-center gap-2 transition-colors hover:text-white"
                >
                  <Mail aria-hidden="true" className="size-3.5" />
                  {supportEmail}
                </a>
              </p>
            </address>

            <p className="mt-6 text-sm font-medium text-white">Stay in touch</p>
            <div className="mt-2.5">
              <NewsletterForm />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4">
            {footerLinks.map(({ title, links }) => (
              <div key={title}>
                <h3 className="text-sm font-medium text-white">{title}</h3>
                <ul className="mt-3 space-y-0.5">
                  {links.map(({ label, href }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="inline-block py-1 text-sm text-white/65 transition-colors hover:text-white"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-5 text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 {siteName}</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {policyLinks.map(({ label, href }) => (
              <li key={href}>
                <Link href={href} className="transition-colors hover:text-white">
                  {label}
                </Link>
              </li>
            ))}
            {socials.map(({ label, href }) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-white">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
