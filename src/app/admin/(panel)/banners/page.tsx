import { redirect } from "next/navigation";

/** Banners moved under Marketing; old links and bookmarks land there. */
export default function OldBannersPage() {
  redirect("/admin/marketing/banners");
}
