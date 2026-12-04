import { Suspense } from "react";

import { MarketingTabList, MarketingTabs } from "@/components/admin/marketing-tabs";

/**
 * Marketing: everything that changes what shoppers pay or see as a promotion, in one place. The
 * automatic offers and the announcement, the coupon codes, and the home page banners.
 */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6 pb-12">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-gray-950 sm:text-3xl">Marketing</h1>
        <p className="mt-1 text-sm text-gray-500">
          Offers, sales, coupon codes and banners. Everything here shows on the store and is used at checkout.
        </p>
      </div>
      <Suspense fallback={<MarketingTabList active="" />}>
        <MarketingTabs />
      </Suspense>
      {children}
    </div>
  );
}
