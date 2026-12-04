"use client";

import { ArrowDownRight, ArrowUpRight, Check, ChevronDown, RotateCw, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { type PointerEvent, type ReactNode, useEffect, useRef, useState, useTransition } from "react";

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { smoothPath } from "@/lib/chart-path";
import { type DashboardRange, dashboardRanges, percentChange, type PeriodFigure } from "@/lib/dashboard-range";

/** The pieces the admin report pages (Dashboard, Traffic) share, so they look and behave the same. */

export const cardClass = "rounded-2xl border border-gray-200 bg-white";
export const cardTitleClass = "text-[0.95rem] font-semibold text-gray-950";

const updatedTime = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** "1 order", "3 orders". */
export function plural(count: number, one: string, many = `${one}s`) {
  return `${count.toLocaleString("en-IN")} ${count === 1 ? one : many}`;
}

/** Rupees in the Indian short form for chart labels: ₹950, ₹45K, ₹1.2L, ₹3.4Cr. */
export function compactRupees(paise: number) {
  const rupees = paise / 100;
  const trim = (value: number) => value.toFixed(value < 10 ? 1 : 0).replace(/\.0$/, "");
  if (rupees >= 10_000_000) return `₹${trim(rupees / 10_000_000)}Cr`;
  if (rupees >= 100_000) return `₹${trim(rupees / 100_000)}L`;
  if (rupees >= 1_000) return `₹${trim(rupees / 1_000)}K`;
  return `₹${Math.round(rupees)}`;
}

/**
 * Moving between periods (kept in the address as `?range=`) and reloading the numbers, both inside a
 * transition: the page stays on screen and dims a little while the new numbers load.
 */
export function useRangeNavigation(basePath: string, range: DashboardRange) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [requestedRange, setRequestedRange] = useState<DashboardRange>(range);

  function selectRange(next: DashboardRange) {
    if (next === range) return;
    setRequestedRange(next);
    startTransition(() => {
      router.push(next === "30d" ? basePath : `${basePath}?range=${next}`, { scroll: false });
    });
  }

  function refresh() {
    startTransition(() => router.refresh());
  }

  return { activeRange: isPending ? requestedRange : range, isPending, selectRange, refresh };
}

/** A thin bar along the top of the screen while new numbers load. */
export function LoadingBar({ active }: { active: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-[#2f6f57] transition-all duration-500 ${
        active ? "scale-x-75 opacity-100" : "scale-x-0 opacity-0"
      }`}
    />
  );
}

export function RefreshButton({ onClick, isPending, updatedAt }: { onClick: () => void; isPending: boolean; updatedAt: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isPending}
      className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60"
    >
      <RotateCw aria-hidden="true" className={`size-3.5 ${isPending ? "animate-spin" : ""}`} />
      <span>Refresh</span>
      <span suppressHydrationWarning className="hidden font-normal text-gray-400 md:inline">
        · Updated {updatedTime.format(new Date(updatedAt))}
      </span>
    </button>
  );
}

/** Today / 7 days / 30 days / 90 days / 12 months, with what the numbers are compared with. */
export function PeriodTabs({
  activeRange,
  onSelect,
  compareLabel,
}: {
  activeRange: DashboardRange;
  onSelect: (range: DashboardRange) => void;
  compareLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div
        role="group"
        aria-label="Period"
        className="grid w-full grid-cols-5 rounded-xl border border-gray-200 bg-white p-1 sm:inline-flex sm:w-auto"
      >
        {dashboardRanges.map(({ key, label, short }) => (
          <button
            key={key}
            type="button"
            aria-pressed={activeRange === key}
            onClick={() => onSelect(key)}
            className={`cursor-pointer rounded-lg px-2 py-1.5 text-xs font-semibold transition-all sm:px-3.5 ${
              activeRange === key ? "bg-[#e7f3ee] text-[#1f4d3c] ring-1 ring-inset ring-[#2f6f57]/25" : "text-gray-600 hover:text-gray-950"
            }`}
          >
            <span className="sm:hidden">{short}</span>
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-gray-500">
        Compared with the <span className="font-medium text-gray-700">{compareLabel}</span>
      </p>
    </div>
  );
}

const dayMonth = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const dayMonthYear = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const monthOnly = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "Asia/Kolkata" });
const monthYear = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const yearOf = new Intl.DateTimeFormat("en-IN", { year: "numeric", timeZone: "Asia/Kolkata" });

function rangeName(range: DashboardRange) {
  const label = dashboardRanges.find(({ key }) => key === range)?.label ?? "";
  return range === "today" ? "Today" : `Last ${label}`;
}

/** "Last 30 days: 2 Nov – 1 Dec 2026", "Today: 1 Dec 2026", "Last 12 months: Jan – Dec 2026". */
export function periodText(range: DashboardRange, startIso: string, endIso: string) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (range === "today") return `Today: ${dayMonthYear.format(end)}`;
  const sameYear = yearOf.format(start) === yearOf.format(end);
  if (range === "12m") return `${rangeName(range)}: ${(sameYear ? monthOnly : monthYear).format(start)} – ${monthYear.format(end)}`;
  return `${rangeName(range)}: ${(sameYear ? dayMonth : dayMonthYear).format(start)} – ${dayMonthYear.format(end)}`;
}

/** The period as a round pill that opens a list of periods. */
export function PeriodMenu({
  range,
  activeRange,
  onSelect,
  startIso,
  endIso,
}: {
  /** The period the numbers on screen are for. */
  range: DashboardRange;
  /** The period chosen, which may still be loading. */
  activeRange: DashboardRange;
  onSelect: (range: DashboardRange) => void;
  startIso: string;
  endIso: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex h-11 max-w-full cursor-pointer items-center gap-2 rounded-full bg-gray-200/70 px-5 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-200 data-[state=open]:bg-gray-200"
        >
          <span className="truncate" suppressHydrationWarning>
            {activeRange === range ? periodText(range, startIso, endIso) : `${rangeName(activeRange)}…`}
          </span>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-[13rem]">
        {dashboardRanges.map(({ key }) => (
          <DropdownMenuItem
            key={key}
            onSelect={() => onSelect(key)}
            className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm"
          >
            {rangeName(key)}
            {activeRange === key && <Check aria-hidden="true" className="size-4 text-gray-900" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The change against the previous period as "↑ 12%", green when up and red when down. Nothing when the
 * previous period had nothing to compare with.
 */
export function Change({ figure, compareLabel }: { figure: PeriodFigure; compareLabel: string }) {
  const change = percentChange(figure.current, figure.previous);
  if (change === null) return null;
  if (change === 0) return <span className="text-xs font-semibold text-gray-500">No change</span>;
  const up = change > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      title={`Compared with the ${compareLabel}`}
      className={`inline-flex items-center gap-0.5 text-xs font-semibold ${up ? "text-emerald-600" : "text-rose-600"}`}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {Math.abs(change)}%
    </span>
  );
}

export function KpiCard({
  icon: Icon,
  tone,
  title,
  value,
  figure,
  compareLabel,
  note,
}: {
  icon: LucideIcon;
  /** Background and text colour of the icon, for example "bg-blue-50 text-blue-600". */
  tone: string;
  title: string;
  value: string;
  figure?: PeriodFigure;
  compareLabel: string;
  note: ReactNode;
}) {
  const comparable = figure !== undefined && percentChange(figure.current, figure.previous) !== null;
  return (
    <div className={`${cardClass} flex flex-col p-4 sm:p-5`}>
      <div className="flex items-center gap-2.5">
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg sm:size-9 ${tone}`}>
          <Icon aria-hidden="true" className="size-4 sm:size-[1.1rem]" />
        </span>
        <p className="text-[0.8rem] leading-snug font-medium text-gray-600 sm:text-sm">{title}</p>
      </div>
      <p className="mt-4 text-xl leading-tight font-medium tracking-tight text-gray-950 tabular-nums sm:text-[1.75rem]">{value}</p>
      <div className="mt-auto space-y-0.5 pt-2 text-xs leading-relaxed text-gray-500">
        {comparable && figure && (
          <p className="flex flex-wrap items-center gap-x-1.5">
            <Change figure={figure} compareLabel={compareLabel} />
            <span>vs {compareLabel}</span>
          </p>
        )}
        <p>{note}</p>
      </div>
    </div>
  );
}

/** A two-way switch inside a card, such as Sales / Orders. */
export function MetricSwitch<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl bg-gray-100 p-1">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={value === option.key}
          onClick={() => onChange(option.key)}
          className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
            value === option.key ? "bg-white text-gray-950 shadow-2xs" : "text-gray-500 hover:text-gray-900"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** A round number just above `value`, so the chart's top line has a clean label. */
function niceCeiling(value: number, wholeNumbers: boolean, emptyTop: number) {
  if (value <= 0) return emptyTop;
  // Counts get a top that divides by four, so every grid line is a whole number.
  if (wholeNumbers && value <= 12) return Math.max(4, Math.ceil(value / 4) * 4);
  const power = 10 ** Math.floor(Math.log10(value));
  const fraction = value / power;
  // Each of these divides into four round steps: 60 → 15, 30, 45, 60.
  return ([1.2, 1.6, 2, 2.4, 3.2, 4, 6, 8, 10].find((step) => fraction <= step) ?? 10) * power;
}

/** One point of a trend chart; `upcoming` marks the hours of today still to come. */
export type TrendPoint = { key: string; label: string; title: string; upcoming?: boolean };

/**
 * A line chart of the period, drawn as SVG from the real numbers, with a tooltip for each point. It is
 * drawn at the width it really has, so its text stays readable on a phone, and the pointer (mouse or
 * finger) can move along it to read each point.
 *
 * The default is the Dashboard's filled lime chart. `look="line"` is the plainer Shop stats chart: a
 * smooth line with a dot on each point, every axis step labelled and only the first and last dates.
 */
export function TrendChart({
  points,
  values,
  wholeNumbers,
  formatAxis,
  label,
  emptyText,
  tooltip,
  look = "area",
  color,
  legend,
  emptyTop,
}: {
  points: TrendPoint[];
  values: number[];
  /** Counts (orders, visitors) rather than money, so the axis has whole steps. */
  wholeNumbers: boolean;
  formatAxis: (value: number) => string;
  /** For screen readers, for example "Sales over the period". */
  label: string;
  emptyText: string;
  /** The lines under the point's title in the tooltip. */
  tooltip: (index: number) => ReactNode;
  look?: "area" | "line";
  color?: string;
  /** A small key under the chart, for example "Visits". */
  legend?: string;
  /** The top of the axis when every value is zero (default 4 for counts, ₹1,000 for money). */
  emptyTop?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [width, setWidth] = useState(560);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const plain = look === "line";
  const stroke = color ?? "#2f6f57";
  const highest = Math.max(0, ...values);
  const top = niceCeiling(highest, wholeNumbers, emptyTop ?? (wholeNumbers ? 4 : 100_000));

  const narrow = width < 520;
  const height = plain ? (narrow ? 200 : 230) : narrow ? 220 : 280;
  const left = narrow ? 42 : 52;
  const right = plain ? 16 : 12;
  const topPad = 14;
  const bottom = 30;
  const innerWidth = width - left - right;
  const innerHeight = height - topPad - bottom;
  // The plain chart runs edge to edge, first point on the axis; the filled one centres each point.
  const step = plain ? innerWidth / Math.max(points.length - 1, 1) : innerWidth / Math.max(points.length, 1);
  const x = (index: number) => (plain ? left + step * index : left + step * index + step / 2);
  const y = (value: number) => topPad + innerHeight - (value / top) * innerHeight;
  const baseline = topPad + innerHeight;

  // Today's line stops at the current hour; the hours still to come stay empty.
  const firstUpcoming = points.findIndex((point) => point.upcoming);
  const lastIndex = firstUpcoming === -1 ? points.length - 1 : Math.max(0, firstUpcoming - 1);
  const drawn = values.slice(0, lastIndex + 1);
  const line = plain
    ? smoothPath(
        drawn.map((_, index) => x(index)),
        drawn.map((value) => y(value)),
      )
    : drawn.map((value, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(lastIndex).toFixed(1)},${baseline} L${x(0).toFixed(1)},${baseline} Z`;
  // About one label per 70 pixels, so they never run into each other.
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(innerWidth / 70))));
  const showLabel = (index: number) =>
    plain ? index === 0 || index === points.length - 1 : (points.length - 1 - index) % labelEvery === 0;
  // Dots only while they have room; 90 dots in a row would be a blur.
  const dots = plain && step >= 9;
  const active = hover === null ? null : points[hover];

  function pointAt(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - box.left) / box.width) * width;
    const index = plain ? Math.round((position - left) / step) : Math.floor((position - left) / step);
    setHover(Math.min(lastIndex, Math.max(0, index)));
  }

  return (
    <div ref={boxRef} className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        className="block touch-pan-y overflow-visible select-none"
        role="img"
        aria-label={label}
        onPointerMove={pointAt}
        onPointerDown={pointAt}
        onPointerLeave={() => setHover(null)}
      >
        {!plain && (
          <defs>
            <linearGradient id="trend-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2f6f57" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#2f6f57" stopOpacity="0" />
            </linearGradient>
          </defs>
        )}

        {[0, 0.25, 0.5, 0.75, 1].map((share) => (
          <g key={share}>
            <line
              x1={left}
              x2={width - right}
              y1={y(top * share)}
              y2={y(top * share)}
              stroke={share === 0 ? "#d1d5db" : plain ? "#e5e7eb" : "#f0f1f3"}
              strokeDasharray={share === 0 || plain ? undefined : "4 4"}
            />
            {(plain || share % 0.5 === 0) && (
              <text x={left - 8} y={y(top * share) + 4} textAnchor="end" className="fill-gray-500 text-[11px]">
                {formatAxis(top * share)}
              </text>
            )}
          </g>
        ))}

        {!plain && <path d={area} fill="url(#trend-area)" />}
        <path d={line} fill="none" stroke={stroke} strokeWidth={plain ? 2 : 2.25} strokeLinejoin="round" strokeLinecap="round" />
        {dots &&
          drawn.map((value, index) => (
            <circle key={points[index].key} cx={x(index)} cy={y(value)} r={narrow ? 2.5 : 3.25} fill={stroke} />
          ))}

        {/* Counted back from the last point, so today always has a label and none overlap. */}
        {points.map((point, index) =>
          showLabel(index) ? (
            <text
              key={point.key}
              x={x(index)}
              y={height - 8}
              textAnchor={plain ? (index === 0 ? "start" : "end") : "middle"}
              className="fill-gray-500 text-[11px]"
            >
              {point.label}
            </text>
          ) : null,
        )}

        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={topPad} y2={baseline} stroke="#9ca3af" strokeDasharray="3 3" />
            <circle
              cx={x(hover)}
              cy={y(values[hover])}
              r="5"
              fill="#ffffff"
              stroke={stroke}
              strokeWidth="2"
            />
          </g>
        )}

        {firstUpcoming !== -1 && (
          <circle cx={x(lastIndex)} cy={y(values[lastIndex])} r="3.5" fill={stroke}>
            <title>Now</title>
          </circle>
        )}
      </svg>

      {highest === 0 && (
        <p className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-center" style={{ height: baseline }}>
          <span className="rounded-full border border-gray-200 bg-white px-4 py-1.5 text-sm text-gray-500">{emptyText}</span>
        </p>
      )}

      {legend && (
        <p className="mt-1 flex items-center justify-end gap-1.5 text-xs text-gray-600">
          <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: stroke }} />
          {legend}
        </p>
      )}

      {active && hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs whitespace-nowrap text-gray-900 shadow-lg"
          style={{ left: `${Math.min(85, Math.max(15, (x(hover) / width) * 100))}%` }}
        >
          <p className="font-semibold text-[#2f6f57]">{active.title}</p>
          <div className="mt-0.5 space-y-px">{tooltip(hover)}</div>
        </div>
      )}
    </div>
  );
}

/** A row with a label, a number and a bar showing its share of the largest row. */
export function ShareBar({
  icon,
  label,
  value,
  detail,
  share,
  barClass = "bg-[#2f6f57]",
}: {
  icon?: ReactNode;
  label: ReactNode;
  value: string;
  detail?: string;
  /** 0 to 100. */
  share: number;
  barClass?: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="flex min-w-0 items-center gap-2 font-medium text-gray-800">
          {icon}
          <span className="truncate">{label}</span>
        </span>
        <span className="shrink-0 font-semibold text-gray-950 tabular-nums">
          {value}
          {detail && <span className="ml-1.5 text-xs font-normal text-gray-500">{detail}</span>}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-gray-100">
        <div className={`h-full rounded-full ${barClass} transition-all duration-500`} style={{ width: `${Math.max(2, share)}%` }} />
      </div>
    </div>
  );
}
