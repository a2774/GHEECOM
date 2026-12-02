import { CheckCircle2, Plus, Tag } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";

import { istDay, saleDays, saleEnd, saleLabel, saleStatus, type SaleStatus } from "@/lib/sales";
import { deleteSale, endSale } from "@/server/actions/admin-sales";
import { requireAdmin } from "@/server/auth/admin-session";
import { getSales, listSaleProducts } from "@/server/services/sales";

export const metadata = { title: "Sales | Marketing | Admin | Ganga Handmade" };

export const instant = false;

const dayFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

const statusStyle: Record<SaleStatus, { label: string; className: string }> = {
  live: { label: "Live", className: "bg-[#e7f3ee] text-[#2f6f57]" },
  scheduled: { label: "Scheduled", className: "bg-gray-100 text-gray-700" },
  ended: { label: "Ended", className: "bg-gray-100 text-gray-400" },
};

/** The sales set up under Marketing, newest first, with what each one does and when. */
export default async function MarketingSalesPage({ searchParams }: { searchParams: Promise<{ created?: string }> }) {
  await requireAdmin("admin");
  await connection();
  const [{ created }, sales, products] = await Promise.all([searchParams, getSales(), listSaleProducts()]);
  const now = new Date();
  const titles = new Map(products.map(({ id, title }) => [id, title]));

  return (
    <div className="max-w-4xl space-y-5">
      {created && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-[#cfe5da] bg-[#f1f8f4] px-4 py-3 text-sm text-[#2f6f57]">
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
          Sale {created} is set up. Its prices show on the store and at checkout on its dates.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-gray-600">
          A sale lowers product prices for a few days. Shoppers see the sale price everywhere on the store, and the cart,
          checkout and order charge it.
        </p>
        <Link
          href="/admin/marketing/sales/new"
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#2f6f57] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#265a47]"
        >
          <Plus aria-hidden="true" className="size-4" />
          Set up a sale
        </Link>
      </div>

      {sales.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-gray-100 text-gray-600">
            <Tag aria-hidden="true" className="size-5" />
          </span>
          <p className="mt-3 font-semibold text-gray-900">No sales yet</p>
          <p className="mt-1 text-sm text-gray-500">Set up your first sale to lower prices for a few days.</p>
        </div>
      ) : (
        <ul className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200 bg-white">
          {sales.map((sale) => {
            const status = saleStatus(sale, now);
            const firstDay = istDay(new Date(sale.startsAt));
            const lastDay = istDay(new Date(new Date(sale.endsAt).getTime() - 1000));
            const stoppedEarly = sale.stoppedAt !== null && saleEnd(sale) < new Date(sale.endsAt);
            const listings =
              sale.scope === "all"
                ? "All products"
                : sale.productIds.length === 1
                  ? (titles.get(sale.productIds[0]) ?? "1 product")
                  : `${sale.productIds.length} products`;
            return (
              <li key={sale.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-gray-950">{sale.name}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusStyle[status].className}`}>
                      {statusStyle[status].label}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-gray-600">
                    <span className="font-medium text-gray-900">{saleLabel(sale)}</span> · {listings}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {dayFormat.format(new Date(sale.startsAt))} to {dayFormat.format(new Date(new Date(sale.endsAt).getTime() - 1000))} ·{" "}
                    {saleDays(firstDay, lastDay)} days
                    {stoppedEarly && ` · ended early on ${dayFormat.format(saleEnd(sale))}`}
                  </p>
                  {sale.terms && <p className="mt-1 line-clamp-1 text-xs text-gray-400">Terms: {sale.terms}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {status !== "ended" && (
                    <form action={endSale.bind(null, sale.id)}>
                      <button
                        type="submit"
                        className="h-9 cursor-pointer rounded-lg border border-gray-300 bg-white px-3.5 text-sm font-semibold text-gray-800 transition-colors hover:bg-gray-50"
                      >
                        {status === "live" ? "End now" : "Cancel sale"}
                      </button>
                    </form>
                  )}
                  {status !== "live" && (
                    <form action={deleteSale.bind(null, sale.id)}>
                      <button
                        type="submit"
                        className="h-9 cursor-pointer rounded-lg px-3 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
