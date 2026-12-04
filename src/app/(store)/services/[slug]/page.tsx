import { ArrowRight, ChevronRight, Clock, Mail, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BackButton } from "@/components/store/back-button";
import { EnquiryForm } from "@/components/store/enquiry-form";
import { siteName, supportEmail } from "@/lib/site";

import { type ServiceSlug, serviceSlugs, services } from "../content";

type Params = { params: Promise<{ slug: string }> };

// The page sits inside the same width and top space as the shop's pages, under the fixed header.
const pageClass = "mx-auto w-full max-w-7xl px-4 pt-[7.5rem] pb-16 sm:px-6 lg:px-8 lg:pt-32 lg:pb-24";
const sectionTitleClass = "text-xl leading-tight font-medium text-[#111] sm:text-2xl";
const eyebrowClass = "text-xs font-semibold tracking-[0.14em] text-[#8a7a5c] uppercase";

export function generateStaticParams() {
  return serviceSlugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const service = services[slug as ServiceSlug];
  if (!service) return { title: siteName };
  return {
    title: `${service.title} | ${siteName}`,
    description: service.intro,
    alternates: { canonical: `/services/${slug}` },
  };
}

async function Service({ params }: Params) {
  const { slug } = await params;
  const service = services[slug as ServiceSlug];
  if (!service) notFound();
  const others = serviceSlugs.filter((other) => other !== slug);

  return (
    <div className={pageClass}>
      {/* Back and the breadcrumb share one line, like the shop's pages. */}
      <div className="flex items-center gap-3">
        <BackButton fallbackHref="/" className="h-9 shrink-0 px-3 text-sm" />
        <nav aria-label="Breadcrumb" className="min-w-0">
          <ol className="flex min-w-0 items-center gap-1.5 text-sm text-[#555]">
            <li className="shrink-0">
              <Link href="/" className="hover:underline">
                Home
              </Link>
            </li>
            <li aria-hidden="true" className="shrink-0">
              <ChevronRight className="size-4 text-[#999]" />
            </li>
            <li className="shrink-0">Services</li>
            <li aria-hidden="true" className="shrink-0">
              <ChevronRight className="size-4 text-[#999]" />
            </li>
            <li aria-current="page" className="min-w-0 truncate text-[#111]">
              {service.title}
            </li>
          </ol>
        </nav>
      </div>

      {/* The name, what it is and how to ask, beside a photo of the work. */}
      <section className="mt-8 grid items-center gap-10 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16">
        <div>
          <p className={eyebrowClass}>Our services</p>
          <h1 className="mt-3 text-2xl leading-tight font-medium text-[#111] sm:text-[1.75rem]">{service.title}</h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-[#555] sm:text-[1.05rem]">{service.intro}</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="#enquire"
              className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#111] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#333]"
            >
              Get a quote
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <a
              href={`mailto:${supportEmail}?subject=${encodeURIComponent(service.title)}`}
              className="inline-flex h-12 items-center gap-2 rounded-lg border border-[#ddd] bg-white px-5 text-sm font-medium text-[#111] transition-colors hover:border-[#111]"
            >
              <Mail aria-hidden="true" className="size-4" />
              Email us
            </a>
          </div>
          <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#555]">
            <li className="flex items-center gap-2">
              <Clock aria-hidden="true" className="size-4 text-[#8a7a5c]" />
              Reply within a working day
            </li>
            <li className="flex items-center gap-2">
              <MapPin aria-hidden="true" className="size-4 text-[#8a7a5c]" />
              Handmade in Bhadohi
            </li>
          </ul>
        </div>
        <div className="relative mx-auto aspect-[4/5] w-full max-w-[22rem] overflow-hidden rounded-2xl bg-[#f5f3ef] lg:mx-0">
          <Image
            src={service.photo}
            alt={service.photoAlt}
            fill
            priority
            sizes="(min-width: 1024px) 352px, (min-width: 640px) 352px, 90vw"
            className="object-cover"
          />
        </div>
      </section>

      {/* What the service includes. */}
      <section className="mt-16 lg:mt-20">
        <h2 className={sectionTitleClass}>What you get</h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3 lg:gap-5">
          {service.points.map(({ icon: Icon, title, body }) => (
            <li key={title} className="rounded-2xl border border-[#ece7df] bg-white p-6">
              <span className="flex size-11 items-center justify-center rounded-full bg-[#f3ede3] text-[#6f5f43]">
                <Icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
              </span>
              <h3 className="mt-4 text-base font-medium text-[#111]">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#666]">{body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* The steps, numbered and joined by a line on a wide screen. */}
      <section className="mt-16 rounded-2xl bg-[#faf9f7] px-6 py-10 sm:px-10 lg:mt-20 lg:py-12">
        <h2 className={sectionTitleClass}>How it works</h2>
        <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
          {service.steps.map((step, index) => (
            <li key={step} className="relative flex items-start gap-4 lg:flex-col lg:gap-3 lg:pr-6">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[#d9cfbf] bg-white text-sm font-medium text-[#8a7a5c] tabular-nums">
                {index + 1}
              </span>
              {index < service.steps.length - 1 && (
                <span aria-hidden="true" className="absolute top-5 right-2 left-12 hidden h-px bg-[#e5ddd0] lg:block" />
              )}
              <p className="pt-2 text-[0.95rem] leading-snug text-[#111] lg:pt-1">{step}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* The enquiry form, with the other services beside it. */}
      <section
        id="enquire"
        className="mt-16 grid scroll-mt-32 items-start gap-8 lg:mt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-16"
      >
        <div>
          <p className={eyebrowClass}>Get a quote</p>
          <h2 className={`mt-3 ${sectionTitleClass}`}>Tell us what you need</h2>
          <p className="mt-3 max-w-md text-base leading-relaxed text-[#555]">
            Send a few details and we reply within a working day with questions or a quote.
          </p>
          <a
            href={`mailto:${supportEmail}?subject=${encodeURIComponent(service.title)}`}
            className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-[#111] underline-offset-4 hover:underline"
          >
            <Mail aria-hidden="true" className="size-4 text-[#8a7a5c]" />
            {supportEmail}
          </a>

          <p className={`mt-10 ${eyebrowClass}`}>Other services</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {others.map((other) => (
              <li key={other}>
                <Link
                  href={`/services/${other}`}
                  className="inline-flex h-10 items-center rounded-full border border-[#ddd] bg-white px-4 text-sm text-[#333] transition-colors hover:border-[#111] hover:text-[#111]"
                >
                  {services[other].title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <EnquiryForm types={[service.enquiryType]} placeholder={service.formHint} />
      </section>
    </div>
  );
}

/** The top of a service page, shown for a moment while its content arrives after a click. */
function ServiceSkeleton() {
  return (
    <div aria-hidden="true" className={`${pageClass} animate-pulse motion-reduce:animate-none`}>
      <div className="h-9 w-56 rounded-lg bg-[#f2efea]" />
      <div className="mt-8 grid items-center gap-10 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16">
        <div>
          <div className="h-3 w-28 rounded bg-[#f2efea]" />
          <div className="mt-4 h-8 w-64 rounded-md bg-[#f2efea]" />
          <div className="mt-4 h-12 w-full max-w-xl rounded-md bg-[#f2efea]" />
          <div className="mt-7 h-12 w-40 rounded-lg bg-[#f2efea]" />
        </div>
        <div className="mx-auto aspect-[4/5] w-full max-w-[22rem] rounded-2xl bg-[#f2efea] lg:mx-0" />
      </div>
    </div>
  );
}

// The page reads its address (which service), so that part waits behind a placeholder: a click on a
// service link shows the page at once and the content fills in.
export default function ServicePage({ params }: Params) {
  return (
    <main className="bg-white">
      <Suspense fallback={<ServiceSkeleton />}>
        <Service params={params} />
      </Suspense>
    </main>
  );
}
