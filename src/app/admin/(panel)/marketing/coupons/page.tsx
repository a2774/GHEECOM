import { CouponManager } from "@/components/admin/coupon-manager";
import { requireAdmin } from "@/server/auth/admin-session";
import { listAdminCoupons } from "@/server/services/admin";

export const metadata = { title: "Coupons | Marketing | Admin | Ganga Handmade" };

export const instant = false;

/** Coupon codes: live ones show on every product page and work in the cart and at checkout. */
export default async function MarketingCouponsPage() {
  await requireAdmin("admin");
  const rows = await listAdminCoupons();

  return (
    <div className="max-w-4xl">
      <CouponManager initialCoupons={rows} />
    </div>
  );
}
