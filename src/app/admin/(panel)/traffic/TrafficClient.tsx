"use client";

import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Info,
  Link2,
  Mail,
  MessageCircle,
  Monitor,
  Search,
  Share2,
  Smartphone,
  Tablet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";

import {
  cardClass,
  cardTitleClass,
  Change,
  compactRupees,
  LoadingBar,
  PeriodMenu,
  plural,
  RefreshButton,
  ShareBar,
  TrendChart,
  useRangeNavigation,
} from "@/components/admin/admin-stats";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { dashboardRanges, percentChange, type PeriodFigure } from "@/lib/dashboard-range";
import { formatPaise } from "@/lib/format";
import type { ShopStats } from "@/server/services/traffic";

const sinceFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

const chartColor = "#2f6f57";

const sourceIcons: Record<string, LucideIcon> = {
  Direct: Link2,
  Google: Search,
  Bing: Search,
  "Other search": Search,
  Instagram: Share2,
  Facebook: Share2,
  "X (Twitter)": Share2,
  LinkedIn: Share2,
  Pinterest: Share2,
  YouTube: Share2,
  WhatsApp: MessageCircle,
  Email: Mail,
};

const devices: { key: string; label: string; icon: LucideIcon; bar: string }[] = [
  { key: "mobile", label: "Mobile", icon: Smartphone, bar: "bg-[#2f6f57]" },
  { key: "desktop", label: "Computer", icon: Monitor, bar: "bg-[#2f6f57]" },
  { key: "tablet", label: "Tablet", icon: Tablet, bar: "bg-[#2f6f57]" },
];

const pageNames: Record<string, string> = {
  "/": "Home",
  "/products": "Shop",
  "/cart": "Cart",
  "/checkout": "Checkout",
  "/wishlist": "Wishlist",
  "/account": "Account",
  "/track": "Track order",
  "/about": "About us",
  "/contact": "Contact",
  "/our-store": "Our store",
};

/** A readable name for a store page: the product's name, or "Home", "Shop" and so on. */
function pageName(path: string, productTitle: string | null) {
  if (productTitle) return productTitle;
  if (pageNames[path]) return pageNames[path];
  const [, section, slug] = path.split("/");
  const words = (slug ?? section ?? "").replace(/-/g, " ");
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : path;
}

let regionNames: Intl.DisplayNames | null = null;
function countryName(code: string) {
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const count = (value: number) => value.toLocaleString("en-IN");
const percentText = (value: number) => `${Number(value.toFixed(value < 1 ? 2 : 1))}%`;

/** A title with a dotted underline; hovering it explains what the number means. */
function Defined({ children, meaning }: { children: ReactNode; meaning: string }) {
  return (
    <span title={meaning} className="cursor-help underline decoration-gray-400 decoration-dotted underline-offset-4">
      {children}
    </span>
  );
}

/** "↑ 12% vs previous 30 days", or "Not enough data" when the period before had nothing. */
function Comparison({ figure, compareLabel }: { figure: PeriodFigure; compareLabel: string }) {
  if (percentChange(figure.current, figure.previous) === null) {
    return (
      <span className="text-sm text-gray-600">
        <Defined meaning={`Nothing to compare with in the ${compareLabel}`}>Not enough data</Defined>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-gray-600">
      <Change figure={figure} compareLabel={compareLabel} />
      vs {compareLabel}
    </span>
  );
}

/** One of the four chart cards at the top: a title, the big number, how it compares, and its chart. */
function StatChart({
  title,
  meaning,
  value,
  comparison,
  action,
  children,
}: {
  title: string;
  meaning: string;
  value: string;
  comparison: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={`${cardClass} p-4 sm:p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm text-gray-700">
            <Defined meaning={meaning}>{title}</Defined>
          </h2>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="font-serif text-[2.1rem] leading-none tracking-tight text-gray-950 tabular-nums">{value}</p>
            {comparison}
          </div>
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** One of the Shopper stats cards: a tinted top with the number, a sentence and a link below. */
function ShopperCard({
  title,
  value,
  children,
  href,
  linkText,
}: {
  title: string;
  value: string;
  children: ReactNode;
  href?: string;
  linkText?: string;
}) {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
      <div className="bg-gray-100 px-4 py-3">
        <p className="text-sm font-semibold text-gray-900">{title}</p>
        <p className="font-serif text-2xl leading-tight text-gray-950 tabular-nums">{value}</p>
      </div>
      <div className="flex flex-1 flex-col justify-between gap-4 px-4 py-4">
        <p className="text-sm leading-relaxed text-gray-700">{children}</p>
        {href && linkText && (
          <Link href={href} className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-gray-900 hover:underline">
            {linkText}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        )}
      </div>
    </div>
  );
}

/**
 * The admin Shop stats page: visits, orders, conversion rate and revenue for the chosen period
 * against the period before, each with its chart; what shoppers did (wishlists, reviews, repeat
 * buyers, cities, abandoned carts); where visits came from; and how far visits got towards an order.
 * Every number is counted from the store's own records.
 */
export function TrafficClient({ data }: { data: ShopStats }) {
  const { activeRange, isPending, selectRange, refresh } = useRangeNavigation("/admin/traffic", data.range);
  const [source, setSource] = useState<string | null>(null);
  const [showShopper, setShowShopper] = useState(true);

  const rangeLabel = dashboardRanges.find(({ key }) => key === data.range)?.label ?? "";
  const periodName = rangeLabel === "Today" ? "today" : `in the last ${rangeLabel}`;
  const sourceVisits = data.sourceSeries.find((row) => row.source === source)?.visits ?? null;
  const visitValues = sourceVisits ?? data.series.map((point) => point.visits);
  const visitTotal = sourceVisits ? (data.sources.find((row) => row.source === source)?.visits ?? 0) : data.visits.current;
  const totalVisits = data.sources.reduce((total, row) => total + row.visits, 0);
  const totalDeviceVisitors = data.devices.reduce((total, row) => total + row.visitors, 0);
  const countryTotal = data.countries.reduce((total, row) => total + row.visitors, 0);
  const topPageViews = Math.max(1, ...data.pages.map(({ views }) => views));
  const { funnel, shopper } = data;
  const steps = [
    { label: "Visits", count: funnel.visits },
    { label: "Viewed a product", count: funnel.productVisits },
    { label: "Opened the cart", count: funnel.cartVisits },
    { label: "Reached checkout", count: funnel.checkoutVisits },
    { label: "Ordered", count: funnel.orders },
  ];

  return (
    <div className="space-y-6 pb-12">
      <LoadingBar active={isPending} />

      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-medium tracking-tight text-gray-950">Shop stats</h1>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PeriodMenu
            range={data.range}
            activeRange={activeRange}
            onSelect={selectRange}
            startIso={data.periodStart}
            endIso={data.updatedAt}
          />
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-semibold ${
                data.liveNow > 0 ? "border-gray-200 bg-white text-gray-800" : "border-gray-200 bg-white text-gray-500"
              }`}
            >
              <span className="relative flex size-2">
                {data.liveNow > 0 && <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#2f6f57] opacity-60" />}
                <span className={`relative inline-flex size-2 rounded-full ${data.liveNow > 0 ? "bg-[#2f6f57]" : "bg-gray-300"}`} />
              </span>
              {data.liveNow > 0 ? `${plural(data.liveNow, "person", "people")} on the store now` : "No one on the store now"}
            </span>
            <RefreshButton onClick={refresh} isPending={isPending} updatedAt={data.updatedAt} />
          </div>
        </div>
      </div>

      {data.needsSetup ? (
        <div className="flex items-start gap-3 rounded-2xl border border-gray-200 bg-white p-4">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-700">
            <Info aria-hidden="true" className="size-4" />
          </span>
          <div className="text-sm">
            <p className="font-semibold text-gray-950">One step left to start counting visits</p>
            <p className="mt-0.5 text-gray-600">
              Orders, revenue and shopper stats below are already live. To count visits too, run{" "}
              <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-900">npm run db:migrate</code> once in the project
              folder, then refresh this page.
            </p>
          </div>
        </div>
      ) : data.trackingSince ? (
        <p className="-mt-2 text-xs text-gray-500" suppressHydrationWarning>
          Visits counted since {sinceFormat.format(new Date(data.trackingSince))}. No names or IP addresses are stored.
        </p>
      ) : (
        <p className="-mt-2 text-xs text-gray-500">
          Visit counting has started: every page a shopper opens from now on is counted here. No names or IP addresses are stored.
        </p>
      )}

      <div className={`space-y-8 transition-opacity duration-300 ${isPending ? "opacity-60" : "opacity-100"}`}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
          <StatChart
            title="Visits"
            meaning="One visit is one shopper browsing the store; it ends after 30 minutes without opening a page."
            value={count(visitTotal)}
            comparison={
              source ? (
                <span className="text-sm text-gray-600">{percent(visitTotal, totalVisits)}% of all visits</span>
              ) : (
                <Comparison figure={data.visits} compareLabel={data.compareLabel} />
              )
            }
            action={
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    disabled={data.sources.length === 0}
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-gray-100 px-3 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-200 disabled:cursor-default disabled:opacity-60"
                  >
                    {source ?? "All traffic"}
                    <ChevronDown aria-hidden="true" className="size-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {[null, ...data.sources.map((row) => row.source)].map((option) => (
                    <DropdownMenuItem
                      key={option ?? "all"}
                      onSelect={() => setSource(option)}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm"
                    >
                      {option ?? "All traffic"}
                      {source === option && <Check aria-hidden="true" className="size-4" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            }
          >
            <TrendChart
              look="line"
              color={chartColor}
              legend={source ? `Visits from ${source}` : "Visits"}
              points={data.series}
              values={visitValues}
              wholeNumbers
              formatAxis={(value) => count(Math.round(value))}
              label="Visits over the period"
              emptyText="No visits in this period yet"
              tooltip={(index) => (
                <>
                  <p className="font-medium">{plural(visitValues[index], "visit")}</p>
                  {!source && <p className="text-gray-500">{plural(data.series[index].views, "page view")}</p>}
                </>
              )}
            />
          </StatChart>

          <StatChart
            title="Orders"
            meaning="Orders placed in the period, without cancelled or refunded ones."
            value={count(data.orders.current)}
            comparison={<Comparison figure={data.orders} compareLabel={data.compareLabel} />}
          >
            <TrendChart
              look="line"
              color={chartColor}
              legend="Orders"
              points={data.series}
              values={data.series.map((point) => point.orders)}
              wholeNumbers
              formatAxis={(value) => count(Math.round(value))}
              label="Orders over the period"
              emptyText="No orders in this period yet"
              tooltip={(index) => (
                <>
                  <p className="font-medium">{plural(data.series[index].orders, "order")}</p>
                  <p className="text-gray-500">{formatPaise(data.series[index].revenue)}</p>
                </>
              )}
            />
          </StatChart>

          <StatChart
            title="Conversion rate"
            meaning="Out of every 100 visits, how many ended in an order. Only orders placed since visits were first counted."
            value={percentText(data.conversion.current)}
            comparison={<Comparison figure={data.conversion} compareLabel={data.compareLabel} />}
          >
            <TrendChart
              look="line"
              color={chartColor}
              legend="Conversion rate"
              points={data.series}
              values={data.series.map((point) => point.conversion)}
              wholeNumbers={false}
              emptyTop={4}
              formatAxis={(value) => percentText(value)}
              label="Conversion rate over the period"
              emptyText={data.visits.current ? "No orders from visits yet" : "No visits in this period yet"}
              tooltip={(index) => (
                <>
                  <p className="font-medium">{percentText(data.series[index].conversion)}</p>
                  <p className="text-gray-500">{plural(data.series[index].visits, "visit")}</p>
                </>
              )}
            />
          </StatChart>

          <StatChart
            title="Revenue"
            meaning="The total of orders placed in the period, after discounts and with delivery, without cancelled or refunded ones."
            value={formatPaise(data.revenue.current)}
            comparison={<Comparison figure={data.revenue} compareLabel={data.compareLabel} />}
          >
            <TrendChart
              look="line"
              color={chartColor}
              legend="Revenue"
              points={data.series}
              values={data.series.map((point) => point.revenue)}
              wholeNumbers={false}
              formatAxis={compactRupees}
              label="Revenue over the period"
              emptyText="No sales in this period yet"
              tooltip={(index) => (
                <>
                  <p className="font-medium">{formatPaise(data.series[index].revenue)}</p>
                  <p className="text-gray-500">{plural(data.series[index].orders, "order")}</p>
                </>
              )}
            />
          </StatChart>
        </div>

        <section aria-labelledby="shopper-heading">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="shopper-heading" className="font-serif text-3xl text-gray-950">
                Shopper stats
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                What shoppers did on the store, {periodName}. The period is the one chosen at the top.
              </p>
            </div>
            <button
              type="button"
              aria-expanded={showShopper}
              aria-controls="shopper-cards"
              onClick={() => setShowShopper((shown) => !shown)}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-gray-900 hover:bg-gray-100"
            >
              {showShopper ? "Hide" : "Show"}
              {showShopper ? <ChevronUp aria-hidden="true" className="size-4" /> : <ChevronDown aria-hidden="true" className="size-4" />}
            </button>
          </div>

          {showShopper && (
            <div id="shopper-cards" className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <ShopperCard title="Wishlist saves" value={count(shopper.wishlist.saves)} href="/admin/products" linkText="See products">
                {shopper.wishlist.saves > 0
                  ? `${plural(shopper.wishlist.shoppers, "shopper")} saved ${plural(shopper.wishlist.products, "of your products", "of your products")} to their wishlist.`
                  : "No one saved a product to their wishlist in this period."}{" "}
                {count(shopper.wishlist.total)} saves in all.
              </ShopperCard>

              <ShopperCard title="New subscribers" value={count(shopper.subscribers.current)} href="/admin/subscribers" linkText="See subscribers">
                {shopper.subscribers.current > 0
                  ? `${plural(shopper.subscribers.current, "person", "people")} joined your newsletter.`
                  : "No one joined your newsletter in this period."}{" "}
                {plural(shopper.subscribers.total, "subscriber")} in all.
              </ShopperCard>

              <ShopperCard title="Reviews" value={count(shopper.reviews.current)} href="/admin/reviews" linkText="See reviews">
                {shopper.reviews.average !== null
                  ? `Average rating ${shopper.reviews.average} out of 5.`
                  : "No new reviews in this period. Happy buyers can review a rug from their order page."}
                {shopper.reviews.pending > 0 && ` ${plural(shopper.reviews.pending, "review")} waiting for your approval.`}
              </ShopperCard>

              <ShopperCard title="Repeat buyers" value={count(shopper.repeatBuyers.repeat)} href="/admin/customers" linkText="See customers">
                {shopper.repeatBuyers.buyers > 0
                  ? `${count(shopper.repeatBuyers.repeat)} of the ${plural(shopper.repeatBuyers.buyers, "buyer")} in this period had ordered before.`
                  : "No one ordered in this period yet."}
              </ShopperCard>

              <ShopperCard title="Cities reached" value={count(shopper.cities)} href="/admin/orders" linkText="See orders">
                {shopper.cities > 0
                  ? `Orders went to ${plural(shopper.cities, "city", "cities")} in ${plural(shopper.states, "state")}`
                  : "No orders were sent anywhere in this period yet"}
                {shopper.countries > 0 ? `, and visitors came from ${plural(shopper.countries, "country", "countries")}.` : "."}
              </ShopperCard>

              <ShopperCard title="Abandoned carts" value={count(shopper.abandoned.carts)}>
                {shopper.abandoned.carts > 0
                  ? `Shoppers left ${formatPaise(shopper.abandoned.valuePaise)} worth of rugs in ${plural(shopper.abandoned.carts, "cart")} without ordering.`
                  : "No carts were left without an order in this period."}
              </ShopperCard>
            </div>
          )}
        </section>

        <section aria-labelledby="found-heading" className="space-y-4">
          <h2 id="found-heading" className="font-serif text-3xl text-gray-950">
            How shoppers found you
          </h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
            <div className={`${cardClass} p-5 lg:col-span-2`}>
              <h3 className={cardTitleClass}>Where visits come from</h3>
              {data.sources.length === 0 ? (
                <p className="py-10 text-center text-sm text-gray-400">No visits in this period yet.</p>
              ) : (
                <div className="mt-4 space-y-4">
                  {data.sources.map((row) => {
                    const Icon = sourceIcons[row.source] ?? Globe;
                    return (
                      <ShareBar
                        key={row.source}
                        icon={<Icon aria-hidden="true" className="size-4 shrink-0 text-gray-400" />}
                        label={row.source}
                        value={`${percent(row.visits, totalVisits)}%`}
                        detail={plural(row.visits, "visit")}
                        share={percent(row.visits, totalVisits)}
                        barClass="bg-[#2f6f57]"
                      />
                    );
                  })}
                </div>
              )}
              <p className="mt-5 border-t border-gray-100 pt-3 text-xs leading-relaxed text-gray-500">
                Tip: add <span className="font-mono text-gray-600">?utm_source=instagram</span> to links you share, and those visits
                are counted under that name.
              </p>
            </div>

            <div className="space-y-4 lg:space-y-5">
              <div className={`${cardClass} p-5`}>
                <h3 className={cardTitleClass}>Devices</h3>
                <div className="mt-4 space-y-4">
                  {devices.map(({ key, label, icon: Icon, bar }) => {
                    const visitors = data.devices.find((row) => row.device === key)?.visitors ?? 0;
                    const share = percent(visitors, totalDeviceVisitors);
                    return (
                      <ShareBar
                        key={key}
                        icon={<Icon aria-hidden="true" className="size-4 shrink-0 text-gray-400" />}
                        label={label}
                        value={`${share}%`}
                        detail={plural(visitors, "visitor")}
                        share={share}
                        barClass={bar}
                      />
                    );
                  })}
                </div>
              </div>

              {data.countries.length > 0 && (
                <div className={`${cardClass} p-5`}>
                  <h3 className={cardTitleClass}>Countries</h3>
                  <div className="mt-4 space-y-4">
                    {data.countries.map(({ country, visitors }) => (
                      <ShareBar
                        key={country}
                        icon={<Globe aria-hidden="true" className="size-4 shrink-0 text-gray-400" />}
                        label={countryName(country)}
                        value={`${percent(visitors, countryTotal)}%`}
                        detail={plural(visitors, "visitor")}
                        share={percent(visitors, countryTotal)}
                        barClass="bg-[#2f6f57]"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        <section aria-labelledby="funnel-heading" className={`${cardClass} p-5 sm:p-6`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="funnel-heading" className={cardTitleClass}>
              From visit to order
            </h2>
            <p className="text-xs text-gray-500">How many visits reached each step, {periodName}</p>
          </div>
          <ol className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
            {steps.map((step, index) => {
              const share = percent(step.count, funnel.visits);
              return (
                <li key={step.label} className="rounded-xl bg-gray-50 p-4">
                  <p className="text-xs font-medium text-gray-500">
                    {index + 1}. {step.label}
                  </p>
                  <p className="mt-1.5 font-serif text-2xl text-gray-950 tabular-nums">{count(step.count)}</p>
                  <div className="mt-3 h-1.5 rounded-full bg-gray-200/70">
                    <div
                      className="h-full rounded-full bg-[#2f6f57] transition-all duration-500"
                      style={{ width: `${index === 0 ? (funnel.visits ? 100 : 0) : Math.min(100, share)}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-gray-500">{index === 0 ? "Opened the store" : `${share}% of visits`}</p>
                </li>
              );
            })}
          </ol>
        </section>

        <section aria-labelledby="pages-heading" className={`${cardClass} p-5`}>
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="pages-heading" className={cardTitleClass}>
              Most viewed pages
            </h2>
            <span className="text-xs text-gray-500">Views · visitors</span>
          </div>
          {data.pages.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-400">No pages opened in this period yet.</p>
          ) : (
            <ol className="mt-4 space-y-3.5">
              {data.pages.map((page, index) => (
                <li key={page.path} className="flex items-center gap-3">
                  <span className="w-4 shrink-0 text-xs font-semibold text-gray-400 tabular-nums">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <a
                      href={page.path}
                      target="_blank"
                      rel="noreferrer"
                      className="group inline-flex max-w-full items-center gap-1 text-sm font-medium text-gray-900 hover:underline"
                    >
                      <span className="truncate">{pageName(page.path, page.productTitle)}</span>
                      <ExternalLink aria-hidden="true" className="size-3 shrink-0 text-gray-300 group-hover:text-gray-500" />
                    </a>
                    <p className="truncate font-mono text-[0.7rem] text-gray-400">{page.path}</p>
                    <div className="mt-1.5 h-1.5 rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-[#2f6f57] transition-all duration-500"
                        style={{ width: `${Math.max(3, (page.views / topPageViews) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold text-gray-950 tabular-nums">{count(page.views)}</p>
                    <p className="text-xs text-gray-500">{plural(page.visitors, "visitor")}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
