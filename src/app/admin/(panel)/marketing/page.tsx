import { MarketingOffersForm } from "@/components/admin/marketing-offers-form";
import { requireAdmin } from "@/server/auth/admin-session";
import { couponOffers, getLiveCoupons } from "@/server/services/coupons";
import { getStoreSettings } from "@/server/services/settings";

export const metadata = { title: "Marketing | Admin | Ganga Handmade" };

export const instant = false;

export default async function MarketingOffersPage() {
  await requireAdmin("admin");
  const [settings, liveCoupons] = await Promise.all([getStoreSettings(), getLiveCoupons()]);

  return (
    <MarketingOffersForm
      initialOffers={settings.offers}
      initialAnnouncement={settings.announcement}
      liveCoupons={couponOffers(liveCoupons)}
    />
  );
}
