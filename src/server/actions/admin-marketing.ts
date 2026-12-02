"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";

import { logAdminAction, requireAdmin } from "@/server/auth/admin-session";
import { offerSchema, saveStoreSettings } from "@/server/services/settings";

export type MarketingSaveState = { ok: boolean; message: string } | null;

const formSchema = z.object({
  announcement: z.string().trim().max(160, "Keep the announcement to 160 characters."),
  offers: z.string(),
});

/**
 * Saves the automatic offers (buy-more tiers, cart-value tiers, prepaid discount and the cap on all
 * discounts) and the announcement at the top of the store. Every cart, the checkout, order placement,
 * the product pages and the offer strip read these, so they change for shoppers straight away.
 */
export async function saveMarketing(_previous: MarketingSaveState, form: FormData): Promise<MarketingSaveState> {
  const admin = await requireAdmin("admin");

  const fields = formSchema.safeParse(Object.fromEntries(form));
  if (!fields.success) return { ok: false, message: fields.error.issues[0]?.message ?? "Check the fields." };

  let raw: unknown;
  try {
    raw = JSON.parse(fields.data.offers);
  } catch {
    return { ok: false, message: "The offers could not be read. Reload the page and try again." };
  }
  const offers = offerSchema.safeParse(raw);
  if (!offers.success) {
    return { ok: false, message: "Check the offers: items 2 to 50, discounts 0 to 90% (prepaid up to 50%)." };
  }

  // Kept in order, so the store lists "Buy 3" before "Buy 4" and the smaller spend first.
  const { bundleTiers, valueTiers, prepaidPercent, maxDiscountPercent } = offers.data;
  await saveStoreSettings({
    announcement: fields.data.announcement,
    offers: {
      bundleTiers: [...bundleTiers].sort((a, b) => a.minItems - b.minItems),
      valueTiers: [...valueTiers].sort((a, b) => a.minPaise - b.minPaise),
      prepaidPercent,
      maxDiscountPercent,
    },
  });

  await logAdminAction(admin, "update", "marketing offers");
  updateTag("storefront");
  updateTag("products");
  updateTag("admin");
  revalidatePath("/admin/marketing");
  return { ok: true, message: "Saved. Shoppers see the new offers now." };
}
