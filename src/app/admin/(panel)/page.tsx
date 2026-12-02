import { DashboardClient } from "@/components/admin/dashboard-client";
import { isDashboardRange } from "@/lib/dashboard-range";
import { requireAdmin } from "@/server/auth/admin-session";
import { getDashboardData } from "@/server/services/admin";

export const instant = false;

export default async function AdminDashboardPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requireAdmin();
  const { range } = await searchParams;
  const data = await getDashboardData(isDashboardRange(range) ? range : "30d");

  return <DashboardClient data={data} />;
}
