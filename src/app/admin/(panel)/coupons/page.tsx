import { redirect } from "next/navigation";

/** Coupons moved under Marketing; old links and bookmarks land there. */
export default function OldCouponsPage() {
  redirect("/admin/marketing/coupons");
}
