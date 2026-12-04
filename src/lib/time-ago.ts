const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const longDate = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata",
});
const istDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });

/** How long ago `at` was: "Just now", "5 min ago", "3 hours ago", "2 days ago", then the date ("12 Nov"). */
export function timeAgo(at: string | Date, now: number) {
  const time = new Date(at).getTime();
  const passed = Math.max(0, now - time);
  if (passed < minute) return "Just now";
  if (passed < hour) return `${Math.floor(passed / minute)} min ago`;
  if (passed < day) {
    const hours = Math.floor(passed / hour);
    return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  }
  if (passed < 7 * day) {
    const days = Math.floor(passed / day);
    return `${days} ${days === 1 ? "day" : "days"} ago`;
  }
  return shortDate.format(time);
}

/** The heading for the day of `at`, in India time: "Today", "Yesterday" or "Mon, 30 Nov". */
export function dayLabel(at: string | Date, now: number) {
  const date = istDay.format(new Date(at));
  if (date === istDay.format(now)) return "Today";
  if (date === istDay.format(now - day)) return "Yesterday";
  return longDate.format(new Date(at));
}
