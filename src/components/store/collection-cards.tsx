import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { sectionTop } from "@/lib/section-spacing";

import { ProductPhoto } from "./product-photo";
import { SectionTitleRow } from "./section-heading";

export type CollectionCard = {
  name: string;
  href: string;
  /** Cloudinary id of a real product photo. */
  coverId?: string;
  /** A photo stored in this project's public folder, used instead of a product photo. */
  photo?: string;
  /** A small label on the card, such as "Coming soon". */
  badge?: string;
  /** How many live products the collection has, shown under its name. */
  count?: number;
};

export function CollectionSkeleton() {
  return (
    <div className={`mx-auto max-w-7xl px-4 ${sectionTop} sm:px-6 lg:px-8`} aria-hidden="true">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
      <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="aspect-[4/5] animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}

/**
 * A grid of photo cards with the name at the bottom, like the category tiles of a shop app: two across
 * on a phone, four (or five) across on a big screen.
 */
export function CollectionCards({
  id,
  title,
  subtitle,
  href,
  cards,
}: {
  id: string;
  title: string;
  subtitle?: string;
  href?: string;
  cards: CollectionCard[];
}) {
  const columns = cards.length % 5 === 0 ? "lg:grid-cols-5" : "lg:grid-cols-4";

  return (
    <section id={id} className="scroll-mt-32">
      <div className={`mx-auto max-w-7xl px-4 ${sectionTop} sm:px-6 lg:px-8`}>
        <SectionTitleRow title={title} subtitle={subtitle} href={href} />
        <ul className={`mt-5 grid grid-cols-2 gap-3 sm:gap-4 ${columns}`}>
          {cards.map(({ name, href: cardHref, coverId, photo, badge, count }) => (
            <li key={cardHref}>
              <Link href={cardHref} className="group relative block aspect-[4/5] overflow-hidden rounded-xl bg-muted">
                {photo ? (
                  <Image
                    src={photo}
                    alt={`${name} carpets`}
                    fill
                    sizes="(min-width: 1024px) 25vw, 50vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                  />
                ) : coverId ? (
                  <ProductPhoto
                    publicId={coverId}
                    alt={`${name} carpets`}
                    sizes="(min-width: 1024px) 25vw, 50vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                  />
                ) : null}
                {badge && (
                  <span className="absolute top-2.5 left-2.5 rounded bg-white/95 px-2 py-0.5 text-[0.68rem] font-semibold text-[#111]">
                    {badge}
                  </span>
                )}
                <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 to-transparent" />
                <span className="absolute inset-x-3 bottom-3 sm:inset-x-4 sm:bottom-4">
                  <span className="block text-base leading-tight font-semibold text-white sm:text-lg">{name}</span>
                  <span className="mt-1 flex items-center gap-1 text-xs font-medium text-white/85">
                    {count ? `${count} ${count === 1 ? "design" : "designs"}` : "Shop now"}
                    <ArrowRight aria-hidden="true" className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
