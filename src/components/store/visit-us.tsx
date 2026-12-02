import { cacheLife, cacheTag } from "next/cache";
import { Clock, MapPin, Phone } from "lucide-react";
import Image from "next/image";

import { describeDbError } from "@/lib/db-error";
import { sectionTop } from "@/lib/section-spacing";
import { getStoreSettings } from "@/server/services/settings";

import { SectionTitleRow } from "./section-heading";

// Throws on failure so a database error is never cached as "no address".
async function loadStore() {
  "use cache";
  cacheTag("storefront");
  cacheLife("hours");
  return (await getStoreSettings()).store;
}

export async function VisitUs() {
  // If the database is slow or down, this section is left out instead of breaking the whole page.
  let store: Awaited<ReturnType<typeof loadStore>>;
  try {
    store = await loadStore();
  } catch (error) {
    console.error(`Could not load the showroom details: ${describeDbError(error)}`);
    return null;
  }
  if (!store.address) return null;

  const details = [
    { icon: MapPin, label: "Address", value: store.address },
    { icon: Clock, label: "Hours", value: store.hours },
    { icon: Phone, label: "Phone", value: store.phone, href: store.phone ? `tel:${store.phone.replace(/\s/g, "")}` : undefined },
  ].filter(({ value }) => value);

  return (
    <section id="visit" className="scroll-mt-32">
      <div className={`mx-auto max-w-7xl px-4 ${sectionTop} sm:px-6 lg:px-8`}>
        <SectionTitleRow title="Visit our store" subtitle="Come and feel the pile before you choose" />
      </div>
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 pt-5 pb-10 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:pb-16">
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-muted">
          <Image
            src="/images/lifestyle-quiet-corner.jpg"
            alt="Carpets laid out in a calm, sunlit room"
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
        <div>
          <p className="max-w-md text-base leading-relaxed text-[#555]">
            See the colours in daylight and run your hand across the weave before you choose.
          </p>
          <dl className="mt-6">
            {details.map(({ icon: Icon, label, value, href }) => (
              <div key={label} className="flex gap-4 border-t border-[#e5dfd6] py-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f6f1e8]">
                  <Icon aria-hidden="true" className="size-4 text-[#6b1a1a]" strokeWidth={1.75} />
                </span>
                <div>
                  <dt className="text-xs font-medium tracking-wide text-[#777] uppercase">{label}</dt>
                  <dd className="mt-0.5 text-[0.95rem] whitespace-pre-line text-[#111]">
                    {href ? <a href={href} className="underline-offset-4 hover:underline">{value}</a> : value}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
          {store.mapUrl && (
            <a
              href={store.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex h-12 items-center rounded-lg bg-[#111] px-6 text-sm font-semibold tracking-wide text-white uppercase transition-colors hover:bg-[#333]"
            >
              Get directions
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
