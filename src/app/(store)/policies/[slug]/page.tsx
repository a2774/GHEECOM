import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BackButton } from "@/components/store/back-button";

import { policies, type PolicySlug, policySlugs } from "../content";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return policySlugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const policy = policies[slug as PolicySlug];
  return {
    title: policy ? `${policy.title} | Ganga Handmade Export` : "Ganga Handmade Export",
    alternates: { canonical: `/policies/${slug}` },
  };
}

async function Policy({ params }: Params) {
  const { slug } = await params;
  const policy = policies[slug as PolicySlug];
  if (!policy) notFound();

  return (
    <>
      <BackButton fallbackHref="/" />
      <h1 className="text-title font-medium">{policy.title}</h1>
      {policy.sections.map(({ heading, body }) => (
        <section key={heading} className="mt-8">
          <h2 className="text-2xl font-medium tracking-tight">{heading}</h2>
          <p className="mt-2 text-lg leading-relaxed text-muted-foreground">{body}</p>
        </section>
      ))}
    </>
  );
}

/** Shown for a moment while the policy arrives after a click. */
function PolicySkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
      <div className="h-10 w-24 rounded-full bg-muted" />
      <div className="mt-6 h-12 w-2/3 rounded-lg bg-muted" />
      {[0, 1, 2].map((section) => (
        <div key={section} className="mt-8">
          <div className="h-7 w-1/2 rounded-md bg-muted" />
          <div className="mt-3 h-20 w-full rounded-lg bg-muted" />
        </div>
      ))}
    </div>
  );
}

// The page reads its address (which policy), so that part waits behind a placeholder.
export default function PolicyPage({ params }: Params) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-36 pb-20 sm:px-6 lg:pt-40">
      <Suspense fallback={<PolicySkeleton />}>
        <Policy params={params} />
      </Suspense>
    </main>
  );
}
