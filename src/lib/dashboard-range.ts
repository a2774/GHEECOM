/** The periods the admin dashboard can show. */
export const dashboardRanges = [
  { key: "today", label: "Today", short: "Today" },
  { key: "7d", label: "7 days", short: "7D" },
  { key: "30d", label: "30 days", short: "30D" },
  { key: "90d", label: "90 days", short: "90D" },
  { key: "12m", label: "12 months", short: "12M" },
] as const;

export type DashboardRange = (typeof dashboardRanges)[number]["key"];

export function isDashboardRange(value: unknown): value is DashboardRange {
  return dashboardRanges.some(({ key }) => key === value);
}

/**
 * One point of the dashboard chart: `key` matches the database grouping, `label` is the axis text.
 * `upcoming` marks the hours of today that have not come yet, so the chart line stops at now.
 */
export type DashboardBucket = { key: string; label: string; title: string; upcoming?: boolean };

export type DashboardWindow = {
  /** Start of the period shown (inclusive). It runs until now. */
  start: Date;
  /** The period it is compared with: from `previousStart` (inclusive) to `previousEnd` (exclusive). */
  previousStart: Date;
  previousEnd: Date;
  /** How the chart groups orders, and the matching Postgres `to_char` pattern (in Indian time). */
  bucket: "hour" | "day" | "month";
  bucketFormat: "HH24" | "YYYY-MM-DD" | "YYYY-MM";
  buckets: DashboardBucket[];
  /** For "+12% vs …". */
  compareLabel: string;
};

// India has no daylight saving, so Indian time is always UTC + 5:30.
const istOffsetMs = (5 * 60 + 30) * 60 * 1000;
const dayMs = 24 * 60 * 60 * 1000;

const dayLabel = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const dayTitle = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const monthLabel = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "Asia/Kolkata" });
const monthTitle = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** The year, month (0-11), day and hour of `date` in Indian time. */
function istParts(date: Date) {
  const shifted = new Date(date.getTime() + istOffsetMs);
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth(), day: shifted.getUTCDate(), hour: shifted.getUTCHours() };
}

/** Midnight in India `daysAgo` days before the day of `now`, as an instant. */
function istMidnight(now: Date, daysAgo: number) {
  const { year, month, day } = istParts(now);
  return new Date(Date.UTC(year, month, day - daysAgo) - istOffsetMs);
}

/** The first day of the month in India, `monthsAgo` months before the month of `now`. */
function istMonthStart(now: Date, monthsAgo: number) {
  const { year, month } = istParts(now);
  return new Date(Date.UTC(year, month - monthsAgo, 1) - istOffsetMs);
}

const pad = (value: number) => String(value).padStart(2, "0");

/** "YYYY-MM-DD" of `date` in Indian time, the same text as Postgres `to_char(... at time zone 'Asia/Kolkata')`. */
export function istDayKey(date: Date) {
  const { year, month, day } = istParts(date);
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

function hourLabel(hour: number) {
  if (hour === 0) return "12am";
  if (hour < 12) return `${hour}am`;
  if (hour === 12) return "12pm";
  return `${hour - 12}pm`;
}

function dayBuckets(start: Date, days: number): DashboardBucket[] {
  return Array.from({ length: days }, (_, index) => {
    // Noon of each day, so the date is never on the edge of two days.
    const noon = new Date(start.getTime() + index * dayMs + dayMs / 2);
    return { key: istDayKey(noon), label: dayLabel.format(noon), title: dayTitle.format(noon) };
  });
}

/**
 * The period the dashboard shows for `range`, the period before it to compare with, and the points of
 * the chart. Days start at midnight in India. "Today" is compared with yesterday up to the same time,
 * so a morning is never measured against a whole day.
 */
export function dashboardWindow(range: DashboardRange, now: Date): DashboardWindow {
  if (range === "today") {
    const start = istMidnight(now, 0);
    const currentHour = istParts(now).hour;
    return {
      start,
      previousStart: istMidnight(now, 1),
      previousEnd: new Date(now.getTime() - dayMs),
      bucket: "hour",
      bucketFormat: "HH24",
      buckets: Array.from({ length: 24 }, (_, hour) => ({
        key: pad(hour),
        label: hourLabel(hour),
        title: `${hourLabel(hour)} to ${hourLabel((hour + 1) % 24)}`,
        upcoming: hour > currentHour,
      })),
      compareLabel: "same time yesterday",
    };
  }

  if (range === "12m") {
    const start = istMonthStart(now, 11);
    return {
      start,
      previousStart: istMonthStart(now, 23),
      previousEnd: start,
      bucket: "month",
      bucketFormat: "YYYY-MM",
      buckets: Array.from({ length: 12 }, (_, index) => {
        const mid = new Date(istMonthStart(now, 11 - index).getTime() + 14 * dayMs);
        return { key: istDayKey(mid).slice(0, 7), label: monthLabel.format(mid), title: monthTitle.format(mid) };
      }),
      compareLabel: "previous 12 months",
    };
  }

  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const start = istMidnight(now, days - 1);
  return {
    start,
    previousStart: istMidnight(now, 2 * days - 1),
    previousEnd: start,
    bucket: "day",
    bucketFormat: "YYYY-MM-DD",
    buckets: dayBuckets(start, days),
    compareLabel: `previous ${days} days`,
  };
}

/** A figure for the period shown and the same figure for the period it is compared with. */
export type PeriodFigure = { current: number; previous: number };

/** The change from `previous` to `current` in percent, or null when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}
