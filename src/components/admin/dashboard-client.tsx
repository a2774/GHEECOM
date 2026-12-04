"use client";

import {
  ArrowUpRight,
  Banknote,
  Boxes,
  Check,
  ChevronRight,
  Clock,
  CreditCard,
  IndianRupee,
  MessageSquareText,
  Plus,
  Receipt,
  RotateCcw,
  ShoppingCart,
  Star,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import {
  cardClass,
  cardTitleClass,
  Change,
  compactRupees,
  KpiCard,
  LoadingBar,
  MetricSwitch,
  PeriodTabs,
  plural,
  RefreshButton,
  TrendChart,
  useRangeNavigation,
} from "@/components/admin/admin-stats";
import { OrderStatusBadge } from "@/components/admin/order-badges";
import { formatDateTime, OrderTable } from "@/components/admin/order-table";
import { OrderItemPhoto } from "@/components/store/order-item-photo";
import { dashboardRanges } from "@/lib/dashboard-range";
import { formatPaise } from "@/lib/format";
import type { DashboardData } from "@/server/services/admin";

const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

type Metric = "sales" | "orders";
const metrics = [
  { key: "sales", label: "Sales" },
  { key: "orders", label: "Orders" },
] as const;

function AttentionRow({
  icon: Icon,
  label,
  count,
  href,
}: {
  icon: LucideIcon;
  label: string;
  count: number;
  href: string;
}) {
  return (
    <li>
      <Link href={href} className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-gray-50">
        <span
          className={`flex size-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 ${count > 0 ? "text-gray-800" : "text-gray-400"}`}
        >
          <Icon aria-hidden="true" className="size-4" />
        </span>
        <span className={`min-w-0 flex-1 text-sm ${count > 0 ? "font-medium text-gray-900" : "text-gray-500"}`}>{label}</span>
        <span
          className={`min-w-8 rounded-full px-2.5 py-0.5 text-center text-sm font-semibold tabular-nums ${
            count > 0 ? "bg-[#e7f3ee] text-[#1f4d3c]" : "bg-gray-100 text-gray-400"
          }`}
        >
          {count}
        </span>
        <ChevronRight aria-hidden="true" className="size-4 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-gray-500" />
      </Link>
    </li>
  );
}

/**
 * The admin home: what the store sold in the chosen period compared with the one before, what needs
 * doing now, and the latest orders and enquiries. Every number comes from the database. Changing the
 * period loads the new numbers in place, without leaving the page.
 */
export function DashboardClient({ data }: { data: DashboardData }) {
  const { activeRange, isPending, selectRange, refresh } = useRangeNavigation("/admin", data.range);
  const [metric, setMetric] = useState<Metric>("sales");

  const rangeLabel = dashboardRanges.find(({ key }) => key === data.range)?.label ?? "";
  const { attention } = data;
  const attentionTotal = Object.values(attention).reduce((total, count) => total + count, 0);
  const mixTotal = data.paymentMix.cashOrders + data.paymentMix.onlineOrders;
  const topUnits = Math.max(1, ...data.topProducts.map(({ units }) => units));
  const periodTotal = metric === "sales" ? data.sales : data.orders;

  return (
    <div className="space-y-6 pb-12">
      <LoadingBar active={isPending} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-slate-950 sm:text-3xl">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            {plural(data.catalog.active, "live product")} · {plural(data.catalog.draft, "draft")} ·{" "}
            {plural(data.catalog.categories, "category", "categories")} · {plural(data.subscribers, "subscriber")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton onClick={refresh} isPending={isPending} updatedAt={data.updatedAt} />
          <Link
            href="/admin/products/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2f6f57] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#265a47]"
          >
            <Plus aria-hidden="true" className="size-3.5" />
            New product
          </Link>
        </div>
      </div>

      <PeriodTabs activeRange={activeRange} onSelect={selectRange} compareLabel={data.compareLabel} />

      <div className={`space-y-6 transition-opacity duration-300 ${isPending ? "opacity-60" : "opacity-100"}`}>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <KpiCard
            icon={IndianRupee}
            tone="bg-gray-100 text-gray-700"
            title="Sales"
            value={formatPaise(data.sales.current)}
            figure={data.sales}
            compareLabel={data.compareLabel}
            note={
              <>
                <span className="font-medium text-slate-700">{formatPaise(data.paid.current)}</span> already received
              </>
            }
          />
          <KpiCard
            icon={ShoppingCart}
            tone="bg-gray-100 text-gray-700"
            title="Orders"
            value={data.orders.current.toLocaleString("en-IN")}
            figure={data.orders}
            compareLabel={data.compareLabel}
            note={
              data.cancelledOrders > 0
                ? `${data.cancelledOrders} cancelled, not counted`
                : "Cancelled orders are not counted"
            }
          />
          <KpiCard
            icon={Receipt}
            tone="bg-gray-100 text-gray-700"
            title="Average order value"
            value={formatPaise(data.averageOrder.current)}
            figure={data.averageOrder}
            compareLabel={data.compareLabel}
            note="Sales divided by orders"
          />
          <KpiCard
            icon={Users}
            tone="bg-gray-100 text-gray-700"
            title="New customers"
            value={data.customers.current.toLocaleString("en-IN")}
            figure={{ current: data.customers.current, previous: data.customers.previous }}
            compareLabel={data.compareLabel}
            note={`${data.customers.total.toLocaleString("en-IN")} customers in all · ${data.enquiries.current} enquiries`}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <section aria-labelledby="trend-heading" className={`${cardClass} p-5 sm:p-6 xl:col-span-2`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="trend-heading" className={cardTitleClass}>
                  {metric === "sales" ? "Sales" : "Orders"} · {rangeLabel === "Today" ? "today" : `last ${rangeLabel}`}
                </h2>
                <p className="mt-1 flex items-center gap-2 text-2xl font-medium tracking-tight text-slate-950 tabular-nums">
                  {metric === "sales" ? formatPaise(periodTotal.current) : periodTotal.current.toLocaleString("en-IN")}
                  <Change figure={periodTotal} compareLabel={data.compareLabel} />
                </p>
              </div>
              <MetricSwitch label="Chart" options={metrics} value={metric} onChange={setMetric} />
            </div>
            <div className="mt-4">
              <TrendChart
                look="line"
                legend={metric === "sales" ? "Sales" : "Orders"}
                points={data.series}
                values={data.series.map((point) => (metric === "sales" ? point.sales : point.orders))}
                wholeNumbers={metric === "orders"}
                formatAxis={(value) => (metric === "sales" ? compactRupees(value) : String(Math.round(value)))}
                label={`${metric === "sales" ? "Sales" : "Orders"} over the period`}
                emptyText="No orders in this period yet"
                tooltip={(index) => (
                  <>
                    <p className="font-medium">{formatPaise(data.series[index].sales)} sales</p>
                    <p className="text-gray-500">{plural(data.series[index].orders, "order")}</p>
                  </>
                )}
              />
            </div>
          </section>

          <section aria-labelledby="attention-heading" className={`${cardClass} p-5`}>
            <div className="flex items-center justify-between">
              <h2 id="attention-heading" className={cardTitleClass}>
                Needs attention
              </h2>
              {attentionTotal === 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600">
                  <Check aria-hidden="true" className="size-3.5" />
                  All caught up
                </span>
              )}
            </div>
            <ul className="-mx-2 mt-3 space-y-0.5">
              <AttentionRow icon={Clock} label="Orders to confirm" count={attention.toConfirm} href="/admin/orders?status=pending" />
              <AttentionRow icon={Truck} label="Orders to pack and ship" count={attention.toShip} href="/admin/orders" />
              <AttentionRow icon={RotateCcw} label="Return requests" count={attention.returns} href="/admin/returns" />
              <AttentionRow icon={MessageSquareText} label="New enquiries" count={attention.newEnquiries} href="/admin/enquiries?status=new" />
              <AttentionRow icon={Star} label="Reviews to approve" count={attention.pendingReviews} href="/admin/reviews" />
              <AttentionRow icon={Boxes} label="Sizes low on stock" count={attention.lowStock} href="/admin/inventory" />
            </ul>
          </section>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section aria-labelledby="top-heading" className={`${cardClass} p-5 lg:col-span-2`}>
            <div className="flex items-center justify-between">
              <h2 id="top-heading" className={cardTitleClass}>
                Top selling products
              </h2>
              <Link href="/admin/products" className="text-xs font-semibold text-slate-600 hover:text-slate-950">
                All products
              </Link>
            </div>
            {data.topProducts.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">No products sold in this period yet.</p>
            ) : (
              <ol className="mt-4 space-y-3.5">
                {data.topProducts.map((product, index) => (
                  <li key={product.title} className="flex items-center gap-3">
                    <span className="w-4 text-xs font-semibold text-slate-400 tabular-nums">{index + 1}</span>
                    <OrderItemPhoto imageId={product.imageId} color="Ivory" className="size-11" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{product.title}</p>
                      <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#2f6f57] transition-all duration-500"
                          style={{ width: `${Math.max(4, (product.units / topUnits) * 100)}%` }}
                        />
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold text-slate-950 tabular-nums">{formatPaise(product.salesPaise)}</p>
                      <p className="text-xs text-slate-500">
                        {product.units} {product.units === 1 ? "piece" : "pieces"}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section aria-labelledby="mix-heading" className={`${cardClass} p-5`}>
            <h2 id="mix-heading" className={cardTitleClass}>
              How customers pay
            </h2>
            {mixTotal === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">No orders in this period yet.</p>
            ) : (
              <div className="mt-4 space-y-4">
                {[
                  { icon: Banknote, label: "Cash on delivery", orders: data.paymentMix.cashOrders, sales: data.paymentMix.cashSales, bar: "bg-[#2f6f57]" },
                  { icon: CreditCard, label: "Online (Razorpay)", orders: data.paymentMix.onlineOrders, sales: data.paymentMix.onlineSales, bar: "bg-gray-400" },
                ].map(({ icon: Icon, label, orders, sales, bar }) => {
                  const share = Math.round((orders / mixTotal) * 100);
                  return (
                    <div key={label}>
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2 font-medium text-slate-800">
                          <Icon aria-hidden="true" className="size-4 text-slate-500" />
                          {label}
                        </span>
                        <span className="font-semibold text-slate-950 tabular-nums">{share}%</span>
                      </div>
                      <div className="mt-2 h-2 rounded-full bg-slate-100">
                        <div className={`h-full rounded-full ${bar} transition-all duration-500`} style={{ width: `${share}%` }} />
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">
                        {orders} {orders === 1 ? "order" : "orders"} · {formatPaise(sales)}
                      </p>
                    </div>
                  );
                })}
                <dl className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                  <div className="rounded-xl bg-gray-50 px-3 py-2.5">
                    <dt className="text-xs font-medium text-gray-500">Received</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-gray-950 tabular-nums">{formatPaise(data.paid.current)}</dd>
                  </div>
                  <div className="rounded-xl bg-gray-50 px-3 py-2.5">
                    <dt className="text-xs font-medium text-gray-500">Still to collect</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-gray-950 tabular-nums">
                      {formatPaise(Math.max(0, data.sales.current - data.paid.current))}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </section>
        </div>

        <section aria-labelledby="orders-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="orders-heading" className={cardTitleClass}>
              Latest orders
            </h2>
            <Link href="/admin/orders" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-950">
              All orders
              <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>
          <div className="hidden md:block">
            <OrderTable rows={data.recentOrders} emptyMessage="No orders yet. New orders show up here straight away." />
          </div>
          {/* On a phone the wide table becomes a short list; each order opens its page. */}
          <div className={`${cardClass} md:hidden`}>
            {data.recentOrders.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">No orders yet. New orders show up here straight away.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.recentOrders.map((order) => {
                  const pieces = order.items.reduce((total, item) => total + item.quantity, 0);
                  return (
                    <li key={order.id}>
                      <Link href={`/admin/orders/${order.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-slate-50">
                        <OrderItemPhoto imageId={order.items[0]?.imageId ?? null} color={order.items[0]?.color ?? "Ivory"} className="size-12" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-semibold text-slate-900">{order.customerName}</p>
                            <p className="shrink-0 text-sm font-semibold text-slate-950 tabular-nums">{formatPaise(order.totalPaise)}</p>
                          </div>
                          <p className="mt-0.5 truncate font-mono text-[0.7rem] text-slate-500">
                            {order.orderNumber} · {plural(pieces, "piece")}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <OrderStatusBadge status={order.status} />
                            <span className="text-[0.7rem] text-slate-400">{formatDateTime(order.createdAt)}</span>
                          </div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section aria-labelledby="stock-heading" className={`${cardClass} p-5`}>
            <div className="flex items-center justify-between">
              <h2 id="stock-heading" className={cardTitleClass}>
                Low stock
              </h2>
              <Link href="/admin/inventory" className="text-xs font-semibold text-slate-600 hover:text-slate-950">
                Manage stock
              </Link>
            </div>
            {data.lowStock.length === 0 ? (
              <p className="flex items-center gap-2 py-8 text-sm text-slate-500">
                <Check aria-hidden="true" className="size-4 text-[#2f6f57]" />
                Every live size has more than 3 in stock.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {data.lowStock.map((variant) => (
                  <li key={variant.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{variant.title}</p>
                      <p className="text-xs text-slate-500">
                        {variant.color} · {variant.size}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        variant.stock === 0 ? "bg-rose-50 text-rose-700" : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {variant.stock === 0 ? "Out of stock" : `${variant.stock} left`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="enquiries-heading" className={`${cardClass} p-5`}>
            <div className="flex items-center justify-between">
              <h2 id="enquiries-heading" className={cardTitleClass}>
                Latest enquiries
              </h2>
              <Link href="/admin/enquiries" className="text-xs font-semibold text-slate-600 hover:text-slate-950">
                All enquiries
              </Link>
            </div>
            {data.recentEnquiries.length === 0 ? (
              <p className="py-8 text-sm text-slate-500">No enquiries yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {data.recentEnquiries.map((enquiry) => (
                  <li key={enquiry.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-medium text-slate-900">{enquiry.name}</p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold tracking-wide uppercase ${
                          enquiry.status === "new" ? "bg-[#e7f3ee] text-[#1f4d3c]" : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {enquiry.status}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{enquiry.message}</p>
                    <p className="mt-0.5 text-[0.7rem] text-slate-400">
                      <a href={`tel:${enquiry.phone}`} className="hover:text-slate-700 hover:underline">
                        {enquiry.phone}
                      </a>{" "}
                      · {shortDate.format(new Date(enquiry.createdAt))}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
