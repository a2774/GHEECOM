import { Suspense } from "react";

import { AuthProvider } from "@/components/store/auth-provider";
import { Deferred } from "@/components/store/deferred";
import { PageViewTracker } from "@/components/store/page-view-tracker";
import { SiteFooter } from "@/components/store/site-footer";
import { SiteHeader } from "@/components/store/site-header";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      {/* Counts page views for the admin Traffic page; it draws nothing. */}
      <Suspense fallback={null}>
        <PageViewTracker />
      </Suspense>
      <SiteHeader />
      {children}
      <Deferred height={520}>
        <Suspense>
          <SiteFooter />
        </Suspense>
      </Deferred>
    </AuthProvider>
  );
}
