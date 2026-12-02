import { after, NextResponse, userAgent } from "next/server";

import { describeDbError } from "@/lib/db-error";
import { trackedPath, trafficSource } from "@/lib/traffic-source";
import { recordPageView } from "@/server/services/traffic";

const idPattern = /^[A-Za-z0-9-]{8,64}$/;
// Search engines and test browsers that run the page's script are not shoppers. (Link previews from
// WhatsApp or Facebook never run it, so they never reach this route.)
const robotPattern = /bot|crawl|spider|slurp|headless|lighthouse|pingdom|gtmetrix/i;

const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");

/**
 * Records that a shopper opened a store page (sent by the page-view tracker in the store layout). It
 * answers at once and writes the row after the response, so it never slows the shopper down.
 */
export async function POST(request: Request) {
  const done = new NextResponse(null, { status: 204 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const path = trackedPath(text(body?.path, 400));
  const visitorId = text(body?.visitorId, 64);
  const sessionId = text(body?.visitId, 64);
  if (!path || !idPattern.test(visitorId) || !idPattern.test(sessionId)) return done;

  const agent = userAgent(request);
  if (agent.isBot || robotPattern.test(agent.ua)) return done;

  const device = agent.device.type === "mobile" ? "mobile" : agent.device.type === "tablet" ? "tablet" : "desktop";
  const country = request.headers.get("x-vercel-ip-country") ?? request.headers.get("cf-ipcountry");
  const source = trafficSource(text(body?.referrer, 500), text(body?.utmSource, 60), new URL(request.url).hostname);

  after(() =>
    recordPageView({ path, visitorId, sessionId, source, device, country: country?.slice(0, 2) || null }).catch((error) =>
      console.error(`Could not record a page view: ${describeDbError(error)}`),
    ),
  );
  return done;
}
