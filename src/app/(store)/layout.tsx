import { Suspense } from "react";

import { AuthProvider } from "@/components/store/auth-provider";
import { Deferred } from "@/components/store/deferred";
import { PageViewTracker } from "@/components/store/page-view-tracker";
import { SiteFooter } from "@/components/store/site-footer";
import { SiteHeader } from "@/components/store/site-header";
import { poppinsClass } from "@/lib/fonts/poppins";

// Every store page uses one plain face, Poppins, for headings and text alike, so all pages look the
// same. The wrapper adds no box of its own (display: contents), so the page layout is unchanged.
export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`contents ${poppinsClass}`}>
      <AuthProvider>
        {/* Counts page views for the admin Traffic page; it draws nothing. */}
        <Suspense fallback={null}>
          <PageViewTracker />
        </Suspense>
        <SiteHeader />
        {children}
        <Deferred height={380}>
          <Suspense>
            <SiteFooter />
          </Suspense>
        </Deferred>
      </AuthProvider>
    </div>
  );
}
