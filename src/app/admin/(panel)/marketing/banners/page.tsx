import { BannerManager } from "@/components/admin/banner-manager";
import { requireAdmin } from "@/server/auth/admin-session";
import { listAdminBanners } from "@/server/services/admin";

export const metadata = { title: "Banners | Marketing | Admin | Ganga Handmade" };

export const instant = false;

/** The promotion banners on the home page. */
export default async function MarketingBannersPage() {
  await requireAdmin("admin");
  const rows = await listAdminBanners();

  return (
    <div className="max-w-3xl">
      <BannerManager initialBanners={rows} />
    </div>
  );
}
