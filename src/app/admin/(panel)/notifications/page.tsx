import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";

import { NotificationFeed } from "@/components/admin/notification-feed";
import { describeDbError } from "@/lib/db-error";
import { requireAdmin } from "@/server/auth/admin-session";
import { type AdminNotifications, getAdminNotifications } from "@/server/services/admin-notifications";

export const instant = false;

async function loadNotifications(): Promise<AdminNotifications & { failed: boolean; renderedAt: number }> {
  await connection();
  const renderedAt = Date.now();
  try {
    return { ...(await getAdminNotifications(80)), failed: false, renderedAt };
  } catch (error) {
    console.error(`Could not load the notifications: ${describeDbError(error)}`);
    return { notices: [], todo: [], failed: true, renderedAt };
  }
}

/** Everything that happened in the shop in the last 30 days, and the work waiting now. */
export default async function AdminNotificationsPage() {
  await requireAdmin();
  const { failed, renderedAt, ...data } = await loadNotifications();

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-12">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-gray-950 sm:text-3xl">Notifications</h1>
        <p className="mt-1 text-sm text-gray-500">
          New orders, cancellations, returns, enquiries, reviews and sign-ups from the last 30 days, newest first.
        </p>
      </div>

      {failed && (
        <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          The notifications could not be loaded just now. Refresh the page in a moment.
        </p>
      )}

      {data.todo.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
          <h2 className="border-b border-gray-100 px-5 py-3.5 text-base font-semibold text-gray-900">To do</h2>
          <ul className="grid gap-px bg-gray-100 sm:grid-cols-2">
            {data.todo.map((item) => (
              <li key={item.key} className="bg-white sm:last:odd:col-span-2">
                <Link
                  href={item.href}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm font-medium text-gray-800 transition-colors hover:bg-gray-50"
                >
                  {item.label}
                  <ChevronRight aria-hidden="true" className="size-4 text-gray-400" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <NotificationFeed notices={data.notices} renderedAt={renderedAt} />
    </div>
  );
}
