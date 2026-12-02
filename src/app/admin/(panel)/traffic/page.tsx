import { isDashboardRange } from "@/lib/dashboard-range";
import { requireAdmin } from "@/server/auth/admin-session";
import { getShopStats } from "@/server/services/traffic";

import { TrafficClient } from "./TrafficClient";

export const metadata = {
  title: "Shop stats | Admin | Ganga Handmade",
};

export const instant = false;

export default async function AdminShopStatsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requireAdmin("staff");
  const { range } = await searchParams;
  const data = await getShopStats(isDashboardRange(range) ? range : "30d");

  return <TrafficClient data={data} />;
}
