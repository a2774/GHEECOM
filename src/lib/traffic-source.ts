/** Sites people arrive from, by the host of the page that linked to the store. */
const knownSites: [RegExp, string][] = [
  [/(^|\.)google\.[a-z.]+$/, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)(duckduckgo\.com|search\.yahoo\.com|yahoo\.com|yandex\.[a-z.]+|ecosia\.org)$/, "Other search"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "Facebook"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
  [/(^|\.)pinterest\.[a-z.]+$/, "Pinterest"],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, "X (Twitter)"],
  [/(^|\.)linkedin\.com$/, "LinkedIn"],
  [/(^|\.)(mail\.google\.com|outlook\.live\.com|mail\.yahoo\.com)$/, "Email"],
];

/** `utm_source` values people commonly use for the same places. */
const utmNames: Record<string, string> = {
  google: "Google",
  bing: "Bing",
  ig: "Instagram",
  instagram: "Instagram",
  fb: "Facebook",
  facebook: "Facebook",
  wa: "WhatsApp",
  whatsapp: "WhatsApp",
  youtube: "YouTube",
  yt: "YouTube",
  pinterest: "Pinterest",
  email: "Email",
  newsletter: "Email",
};

/**
 * Where a visit came from, for the Traffic page: the `utm_source` of the link when it has one,
 * otherwise the site that linked to the store, and "Direct" when nothing linked (a typed address, a
 * bookmark, or an app that hides the link).
 */
export function trafficSource(referrer: string, utmSource: string, siteHost: string): string {
  const utm = utmSource.trim().toLowerCase();
  if (utm) return utmNames[utm] ?? utm.charAt(0).toUpperCase() + utm.slice(1, 40);

  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "Direct";
  }
  if (!host || host === siteHost.toLowerCase().replace(/^www\./, "")) return "Direct";
  // Gmail and Outlook come before Google so a mail link is not counted as a search.
  const email = knownSites.find(([, name]) => name === "Email");
  if (email && email[0].test(host)) return "Email";
  return knownSites.find(([pattern]) => pattern.test(host))?.[1] ?? host.slice(0, 60);
}

/**
 * The page to record for `pathname`, or null when it is not a store page. Account pages are kept as
 * "/account", so order numbers never reach the traffic table.
 */
export function trackedPath(pathname: string): string | null {
  if (!pathname.startsWith("/") || pathname.length > 300) return null;
  if (/^\/(admin|api|_next)(\/|$)/.test(pathname)) return null;
  if (/^\/account(\/|$)/.test(pathname)) return "/account";
  return pathname;
}
