"use client";

import dynamic from "next/dynamic";
import { useEffect, useSyncExternalStore } from "react";

import { hasAdminHint, probeAdminOnce, subscribeAdminHint } from "@/components/admin/use-admin-feed";

// Its code (the button, the bell and its list) is fetched only in a browser an admin uses, so
// shoppers never download it.
const ShopManagerTools = dynamic(() => import("./shop-manager-tools"), { ssr: false });

/** The place in the store's header for the Shop Manager button and the bell; empty for shoppers. */
export function ShopManagerSlot() {
  const adminHere = useSyncExternalStore(subscribeAdminHint, hasAdminHint, () => false);

  // For an admin who signed in before this button existed: asked once per browser.
  useEffect(() => probeAdminOnce(), []);

  return adminHere ? <ShopManagerTools /> : null;
}
